import { z } from "zod";

import { isConnectedModel } from "./agent-models";
import { PLANS, type Plan } from "./plans";

// Rules for agents that both the browser and the server apply. No database imports here.
export const AGENT_BUILDER_ROLES = ["owner", "admin", "developer", "editor"] as const;

export function canBuildAgents(role: string): boolean {
  return (AGENT_BUILDER_ROLES as readonly string[]).includes(role);
}

/** How many agents a plan may have switched on at once; null means no fixed cap. */
export function activeAgentLimit(planId: string): number | null {
  const plan: Plan = PLANS.find((p) => p.id === planId) ?? PLANS[0]!;
  return plan.activeAgents;
}

export function canTurnOnAgent(planId: string, activeNow: number): boolean {
  const limit = activeAgentLimit(planId);
  return limit === null || activeNow < limit;
}

export const MAX_MESSAGE_LENGTH = 4000;
/** Earlier turns sent to the model with each new message. */
export const HISTORY_TURNS = 20;

export const agentFormSchema = z.object({
  name: z.string().trim().min(1, "Give the agent a name.").max(80),
  description: z.string().trim().max(300),
  instructions: z.string().trim().min(1, "Write what the agent should do.").max(8000),
  greeting: z.string().trim().max(500),
  model: z.string().refine(isConnectedModel, "Choose a connected AI model."),
});
export type AgentForm = z.infer<typeof agentFormSchema>;

export const agentDraftSchema = agentFormSchema.omit({ model: true });
export type AgentDraft = z.infer<typeof agentDraftSchema>;

/** Pulls the agent draft out of a model reply that should be a JSON object. */
export function parseAgentDraft(reply: string): AgentDraft | null {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const raw: unknown = JSON.parse(reply.slice(start, end + 1));
    if (typeof raw !== "object" || raw === null) return null;
    const o = raw as Record<string, unknown>;
    const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const parsed = agentDraftSchema.safeParse({
      name: text(o["name"], 80),
      description: text(o["description"], 300),
      instructions: text(o["instructions"], 8000),
      greeting: text(o["greeting"], 500),
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
