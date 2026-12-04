import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isConnectedModel } from "./agent-models";
import {
  canBuildAgents,
  canTurnOnAgent,
  HISTORY_TURNS,
  MAX_MESSAGE_LENGTH,
  parseAgentDraft,
  type AgentDraft,
} from "./agent-rules";
import { completeText, describeAiFailure, type ChatTurn } from "./ai/providers.server";
import { DAILY_AGENT_MESSAGES } from "./plans";

// Every read below runs as the signed-in person, so row-level security decides which
// workspace's rows they can see. The service-role client is used only after that check,
// for the writes the browser is not allowed to make itself.

const DRAFT_SYSTEM = `You design AI agents for EzanaFlow, an automation platform used by people and businesses in Ethiopia.
From the person's description, write the setup for one agent. Reply with a single JSON object and nothing else, with exactly these keys:
- "name": a short, clear name (at most 60 characters)
- "description": one sentence saying what the agent does (at most 200 characters)
- "instructions": the full instructions the agent will follow, addressed to the agent as "You". Cover its role, what it should and should not do, its tone, the languages it answers in, and what to do when it does not know something. Never invent facts about the business; tell the agent to say when it lacks information.
- "greeting": a one or two sentence opening message the agent says first (at most 300 characters)
Write in the same language as the description.`;

export const draftAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        organizationId: z.uuid(),
        brief: z.string().trim().min(10, "Describe the agent in a sentence or two.").max(2000),
        model: z.string().refine(isConnectedModel),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ draft: AgentDraft } | { error: string }> => {
    const membership = await context.supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", data.organizationId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (membership.error) throw membership.error;
    if (!membership.data || !canBuildAgents(membership.data.role)) {
      return { error: "Your role in this workspace cannot create agents." };
    }
    if (!isConnectedModel(data.model)) return { error: "That AI model is not connected." };

    try {
      const reply = await completeText({
        model: data.model,
        system: DRAFT_SYSTEM,
        turns: [{ role: "user", content: data.brief }],
      });
      const draft = parseAgentDraft(reply);
      if (!draft) return { error: "The AI model did not return a usable draft. Please try again." };
      return { draft };
    } catch (error) {
      return { error: describeAiFailure(error) };
    }
  });

export const setAgentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ agentId: z.uuid(), active: z.boolean() }).parse(d))
  .handler(
    async ({ data, context }): Promise<{ status: "draft" | "active" } | { error: string }> => {
      const agent = await context.supabase
        .from("agents")
        .select("id, organization_id, status, organizations(plan)")
        .eq("id", data.agentId)
        .maybeSingle();
      if (agent.error) throw agent.error;
      if (!agent.data) return { error: "That agent no longer exists." };

      const membership = await context.supabase
        .from("organization_members")
        .select("role")
        .eq("organization_id", agent.data.organization_id)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (membership.error) throw membership.error;
      if (!membership.data || !canBuildAgents(membership.data.role)) {
        return { error: "Your role in this workspace cannot switch agents on or off." };
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      if (data.active && agent.data.status !== "active") {
        const active = await supabaseAdmin
          .from("agents")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", agent.data.organization_id)
          .eq("status", "active");
        if (active.error) throw active.error;
        const plan = agent.data.organizations?.plan ?? "free";
        if (!canTurnOnAgent(plan, active.count ?? 0)) {
          return {
            error:
              "Your plan's limit of active agents is reached. Switch another agent off or upgrade your plan.",
          };
        }
      }

      const status = data.active ? "active" : "draft";
      const update = await supabaseAdmin.from("agents").update({ status }).eq("id", agent.data.id);
      if (update.error) throw update.error;
      return { status };
    },
  );

export const sendAgentMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({ agentId: z.uuid(), content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ reply: string } | { error: string }> => {
    const agent = await context.supabase
      .from("agents")
      .select("id, organization_id, name, instructions, model, status")
      .eq("id", data.agentId)
      .maybeSingle();
    if (agent.error) throw agent.error;
    if (!agent.data) return { error: "That agent no longer exists." };
    if (agent.data.status !== "active")
      return { error: "Switch this agent on before chatting with it." };
    const model = agent.data.model;
    if (!isConnectedModel(model))
      return { error: "This agent's AI model is not connected. Choose another model in Setup." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const usedToday = await supabaseAdmin
      .from("agent_messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", agent.data.organization_id)
      .eq("role", "user")
      .gte("created_at", dayStart.toISOString());
    if (usedToday.error) throw usedToday.error;
    if ((usedToday.count ?? 0) >= DAILY_AGENT_MESSAGES) {
      return { error: "Your workspace has used today's agent messages. They renew tomorrow." };
    }

    const history = await context.supabase
      .from("agent_messages")
      .select("role, content")
      .eq("agent_id", agent.data.id)
      .eq("user_id", context.userId)
      .is("hidden_at", null)
      .order("created_at", { ascending: false })
      .limit(HISTORY_TURNS);
    if (history.error) throw history.error;
    const turns: ChatTurn[] = history.data.reverse().map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    }));
    // The models expect a conversation that opens with the person.
    while (turns[0]?.role === "assistant") turns.shift();
    turns.push({ role: "user", content: data.content });

    let reply: string;
    try {
      reply = (
        await completeText({
          model,
          system: `You are "${agent.data.name}", an AI agent. Follow these instructions:\n\n${agent.data.instructions}`,
          turns,
        })
      ).trim();
    } catch (error) {
      return { error: describeAiFailure(error) };
    }
    if (!reply) return { error: "The AI model returned an empty answer. Please try again." };

    const now = Date.now();
    const base = {
      organization_id: agent.data.organization_id,
      agent_id: agent.data.id,
      user_id: context.userId,
    };
    const saved = await supabaseAdmin.from("agent_messages").insert([
      { ...base, role: "user", content: data.content, created_at: new Date(now).toISOString() },
      {
        ...base,
        role: "assistant",
        content: reply.slice(0, 40000),
        model,
        created_at: new Date(now + 1).toISOString(),
      },
    ]);
    if (saved.error) throw saved.error;
    return { reply };
  });

export const clearAgentChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ agentId: z.uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const agent = await context.supabase
      .from("agents")
      .select("id")
      .eq("id", data.agentId)
      .maybeSingle();
    if (agent.error) throw agent.error;
    if (!agent.data) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Hidden, not deleted, so the day's usage count stays honest.
    const hidden = await supabaseAdmin
      .from("agent_messages")
      .update({ hidden_at: new Date().toISOString() })
      .eq("agent_id", agent.data.id)
      .eq("user_id", context.userId)
      .is("hidden_at", null);
    if (hidden.error) throw hidden.error;
    return { ok: true };
  });
