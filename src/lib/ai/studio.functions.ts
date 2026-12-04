import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import {
  DEFAULT_AGENT_MODEL,
  isConnectedModel,
  type ConnectedModelId,
  type ProviderStatusMap,
} from "../agent-models";
import {
  authenticateWorkspaceToken,
  canReadCredentials,
  extractBearerToken,
} from "../vault/auth.server";
import {
  completeText,
  describeAiError,
  getProviderStatus,
  type AiErrorCode,
  type ChatTurn,
  type WorkspaceAiAuth,
} from "./providers.server";
import type {
  IntegrationCategory,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeKind,
  WorkflowNodeType,
} from "../studio-types";

async function resolveWorkspaceAuthFromServerFn(
  organizationId?: string,
): Promise<{ auth?: WorkspaceAiAuth; error?: string }> {
  if (!organizationId) return {};
  try {
    const req = getRequest();
    const token = extractBearerToken(req);
    if (!token) {
      return {
        error: "Your session expired. Sign in again to use workspace API credentials.",
      };
    }
    const ctx = await authenticateWorkspaceToken(token, organizationId);
    if (!canReadCredentials(ctx.role)) {
      return { error: "Your workspace role cannot invoke workspace AI credentials." };
    }
    return {
      auth: {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        ctx,
      },
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Could not authorize workspace credentials.",
    };
  }
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function asString(v: unknown, fallback = "", max = 8000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : fallback;
}

function asStringArray(v: unknown, maxItems = 8): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 180))
    .slice(0, maxItems);
}

export const getAiProviderStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<ProviderStatusMap> => {
    return getProviderStatus();
  },
);

export type GeneratedAgentPayload = {
  name: string;
  description: string;
  instructions: string;
  greeting: string;
  model: ConnectedModelId;
  tools: string[];
  knowledge: string;
  guardrails: string;
  samplePrompts: string[];
};

const BUILD_AGENT_SYSTEM = `You are EzanaFlow AI Architect, helping businesses (in Ethiopia and globally) design production-ready AI Agents.
Given a user's business goal, reply with ONE valid JSON object and nothing else, using these exact keys:
- "name": concise agent name (max 60 chars)
- "description": clear 1-sentence summary of what the agent handles (max 220 chars)
- "instructions": rich, structured system prompt addressed to the agent as "You". Include role, step-by-step workflow, tone, bilingual English/Amharic awareness if appropriate, escalation rules, and grounding rules.
- "greeting": friendly opening message (max 300 chars)
- "tools": array of 2 to 5 tool names from ["Telegram Bot", "WhatsApp Business", "Gmail", "Google Sheets", "Google Calendar", "Google Drive", "HTTP Request", "Knowledge Base Search", "PostgreSQL", "Chapa Payment Status"]
- "knowledge": concise structured reference facts / FAQ / policies template tailored to the business that the user can edit (max 800 chars)
- "guardrails": concise list of boundaries & safety rules (max 350 chars)
- "samplePrompts": array of 3 realistic test questions a customer or employee would ask this agent.
Write in the same language as the user's request.`;

export const aiBuildAgent = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        prompt: z.string().trim().min(5, "Describe what your AI agent should do.").max(2500),
        architectModel: z.string().refine(isConnectedModel).default(DEFAULT_AGENT_MODEL),
        targetModel: z.string().refine(isConnectedModel).default(DEFAULT_AGENT_MODEL),
        organizationId: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
    }): Promise<{ agent: GeneratedAgentPayload } | { error: string; errorCode?: AiErrorCode }> => {
      const resolvedAuth = await resolveWorkspaceAuthFromServerFn(data.organizationId);
      if (resolvedAuth.error) {
        return { error: resolvedAuth.error, errorCode: "PROVIDER_UNCONFIGURED" };
      }

      try {
        const reply = await completeText({
          model: data.architectModel,
          system: BUILD_AGENT_SYSTEM,
          turns: [{ role: "user", content: data.prompt }],
          jsonMode: true,
          operation: "build_agent",
          auth: resolvedAuth.auth,
        });
        const obj = extractJsonObject(reply);
        if (!obj) {
          return {
            error: "The AI model did not return a structured agent blueprint. Please try again.",
          };
        }
        const name = asString(obj["name"], "Business Assistant", 80);
        const instructions = asString(obj["instructions"], "", 8000);
        if (!instructions) {
          return {
            error:
              "The generated blueprint was incomplete. Please refine your prompt and try again.",
          };
        }
        return {
          agent: {
            name,
            description: asString(obj["description"], "Custom AI agent built with EzanaFlow.", 300),
            instructions,
            greeting: asString(obj["greeting"], `Hello! I'm ${name}. How can I help today?`, 500),
            model: data.targetModel,
            tools: asStringArray(obj["tools"], 6),
            knowledge: asString(obj["knowledge"], "", 2000),
            guardrails: asString(
              obj["guardrails"],
              "Never invent pricing, order IDs, or company policies not present in your instructions or knowledge base.",
              500,
            ),
            samplePrompts: asStringArray(obj["samplePrompts"], 4),
          },
        };
      } catch (error) {
        const info = describeAiError(error);
        return { error: info.message, errorCode: info.code };
      }
    },
  );

export type GeneratedWorkflowPayload = {
  name: string;
  description: string;
  triggerType: string;
  sampleInput: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

const VALID_NODE_TYPES: readonly WorkflowNodeType[] = [
  "manual_trigger",
  "webhook_trigger",
  "schedule_trigger",
  "telegram_trigger",
  "ai_agent",
  "llm_prompt",
  "text_classifier",
  "summarizer",
  "if_else",
  "data_mapper",
  "telegram_send",
  "gmail_send",
  "whatsapp_send",
  "google_sheets",
  "http_request",
  "postgres_query",
  "js_code",
  "webhook_response",
];

function inferKind(type: WorkflowNodeType): WorkflowNodeKind {
  if (type.endsWith("_trigger")) return "Trigger";
  if (
    type === "ai_agent" ||
    type === "llm_prompt" ||
    type === "text_classifier" ||
    type === "summarizer"
  ) {
    return "AI";
  }
  if (type === "if_else") return "Logic";
  if (type === "telegram_send" || type === "gmail_send" || type === "whatsapp_send") {
    return "Communication";
  }
  if (type === "data_mapper" || type === "js_code") return "Data";
  return "Integration";
}

const BUILD_WORKFLOW_SYSTEM = `You are EzanaFlow Workflow Architect, designing n8n-style automated business workflows.
Given a user's automation goal, output ONE valid JSON object with these keys:
- "name": workflow title (max 60 chars)
- "description": 1-sentence description (max 200 chars)
- "triggerType": human-readable trigger label (e.g. "Telegram Bot", "Webhook", "Schedule (Daily 8:00 AM)", "Manual")
- "sampleInput": valid JSON string representing sample input data entering the trigger node (e.g. '{"customer":"Abebe","message":"Do you deliver to Bole?"}')
- "nodes": array of 4 to 6 sequential/branching nodes, each with:
  - "id": short slug (e.g. "n1", "n2", "n3", "n4", "n5")
  - "type": one of ["manual_trigger","webhook_trigger","schedule_trigger","telegram_trigger","ai_agent","llm_prompt","text_classifier","summarizer","if_else","data_mapper","telegram_send","gmail_send","whatsapp_send","google_sheets","http_request","postgres_query","js_code","webhook_response"]
  - "label": short node title (max 28 chars)
  - "x": integer 12..88 (left-to-right column position)
  - "y": integer 20..80 (vertical lane position; keep main flow at 50, branches at 25 and 75)
  - "prompt": (for AI nodes) clear instruction telling the AI what to do with {{input}}
  - "condition": (for if_else nodes) simple condition expression like 'intent == "order"'
  - "endpoint": (for http_request nodes) https URL template if applicable (never include real credentials or API keys)
  - "settings": object of 2-3 string key/value pairs configuring the step (never include secrets)
- "edges": array of connections { "id": "e1", "from": "n1", "to": "n2", "label": optional branch label }`;

export const aiBuildWorkflow = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        prompt: z.string().trim().min(5, "Describe the workflow you want to automate.").max(2500),
        architectModel: z.string().refine(isConnectedModel).default(DEFAULT_AGENT_MODEL),
        nodeModel: z.string().refine(isConnectedModel).default(DEFAULT_AGENT_MODEL),
        organizationId: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
    }): Promise<
      { workflow: GeneratedWorkflowPayload } | { error: string; errorCode?: AiErrorCode }
    > => {
      const resolvedAuth = await resolveWorkspaceAuthFromServerFn(data.organizationId);
      if (resolvedAuth.error) {
        return { error: resolvedAuth.error, errorCode: "PROVIDER_UNCONFIGURED" };
      }

      try {
        const reply = await completeText({
          model: data.architectModel,
          system: BUILD_WORKFLOW_SYSTEM,
          turns: [{ role: "user", content: data.prompt }],
          jsonMode: true,
          operation: "build_workflow",
          auth: resolvedAuth.auth,
        });
        const obj = extractJsonObject(reply);
        if (!obj || !Array.isArray(obj["nodes"]) || obj["nodes"].length === 0) {
          return {
            error: "Could not build a valid workflow graph. Try adding more detail to your prompt.",
          };
        }

        const rawNodes = obj["nodes"] as Array<Record<string, unknown>>;
        const nodes: WorkflowNode[] = rawNodes.slice(0, 8).map((n, index) => {
          const rawType = asString(n["type"], "llm_prompt", 40) as WorkflowNodeType;
          const type: WorkflowNodeType = (VALID_NODE_TYPES as readonly string[]).includes(rawType)
            ? rawType
            : index === 0
              ? "webhook_trigger"
              : "llm_prompt";
          const kind = inferKind(type);
          const rawX = typeof n["x"] === "number" ? n["x"] : Math.min(88, 12 + index * 19);
          const rawY = typeof n["y"] === "number" ? n["y"] : 50;
          const rawSettings =
            typeof n["settings"] === "object" && n["settings"] !== null
              ? (n["settings"] as Record<string, unknown>)
              : {};
          const settings: Record<string, string> = {};
          for (const [k, v] of Object.entries(rawSettings).slice(0, 5)) {
            if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
              settings[k.slice(0, 40)] = String(v).slice(0, 240);
            }
          }
          return {
            id: asString(n["id"], `n${index + 1}`, 24),
            type,
            kind,
            label: asString(n["label"], `Step ${index + 1}`, 32),
            x: Math.max(10, Math.min(90, Math.round(rawX))),
            y: Math.max(18, Math.min(82, Math.round(rawY))),
            ...(kind === "AI" ? { model: data.nodeModel } : {}),
            ...(typeof n["prompt"] === "string" && n["prompt"].trim()
              ? { prompt: n["prompt"].trim().slice(0, 2000) }
              : {}),
            ...(typeof n["condition"] === "string" && n["condition"].trim()
              ? { condition: n["condition"].trim().slice(0, 200) }
              : {}),
            ...(typeof n["endpoint"] === "string" && n["endpoint"].trim()
              ? { endpoint: n["endpoint"].trim().slice(0, 300) }
              : {}),
            settings,
          };
        });

        const nodeIds = new Set(nodes.map((n) => n.id));
        const rawEdges = Array.isArray(obj["edges"])
          ? (obj["edges"] as Array<Record<string, unknown>>)
          : [];
        let edges: WorkflowEdge[] = rawEdges
          .map((e, idx) => ({
            id: asString(e["id"], `e${idx + 1}`, 24),
            from: asString(e["from"], "", 24),
            to: asString(e["to"], "", 24),
            ...(typeof e["label"] === "string" && e["label"].trim()
              ? { label: e["label"].trim().slice(0, 32) }
              : {}),
          }))
          .filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to) && e.from !== e.to);

        if (edges.length === 0 && nodes.length > 1) {
          edges = nodes.slice(0, -1).map((n, idx) => ({
            id: `e${idx + 1}`,
            from: n.id,
            to: nodes[idx + 1]!.id,
          }));
        }

        return {
          workflow: {
            name: asString(obj["name"], "Automated Workflow", 70),
            description: asString(
              obj["description"],
              "AI-generated business automation workflow.",
              220,
            ),
            triggerType: asString(obj["triggerType"], "Webhook", 40),
            sampleInput: asString(
              obj["sampleInput"],
              '{\n  "customer": "Selamawit",\n  "message": "Please confirm my order status and send a summary."\n}',
              2000,
            ),
            nodes,
            edges,
          },
        };
      } catch (error) {
        const info = describeAiError(error);
        return { error: info.message, errorCode: info.code };
      }
    },
  );

export type GeneratedIntegrationPayload = {
  name: string;
  service: string;
  category: IntegrationCategory;
  authType: "Bearer Token" | "API Key" | "OAuth 2.0" | "Webhook Secret" | "None";
  method: "GET" | "POST" | "PUT" | "PATCH";
  endpointTemplate: string;
  headersJson: string;
  payloadTemplate: string;
  description: string;
};

const BUILD_INTEGRATION_SYSTEM = `You are EzanaFlow Integration Engineer.
Generate a clean, standards-compliant API/Webhook integration configuration as ONE valid JSON object with keys:
- "name": connector name (max 60 chars)
- "service": service name (e.g. "Telegram Bot API", "Google Sheets", "Gmail", "WhatsApp Cloud API", "Chapa Payment", "Slack", "PostgreSQL REST", "Custom Webhook")
- "category": one of ["Messaging", "Workspace", "AI Models", "Data & Payments", "Developer"]
- "authType": one of ["Bearer Token", "API Key", "OAuth 2.0", "Webhook Secret", "None"]
- "method": one of ["GET", "POST", "PUT", "PATCH"]
- "endpointTemplate": realistic HTTPS endpoint URL (never put real secrets inside the URL)
- "headersJson": valid JSON string for HTTP headers using placeholder variables like "{{API_KEY}}"
- "payloadTemplate": valid JSON string for the request body (or "{}" for GET)
- "description": 1-2 sentence explanation of how this connector integrates with workflows and AI agents.`;

export const aiBuildIntegration = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        prompt: z
          .string()
          .trim()
          .min(4, "Describe the service or API you want to connect.")
          .max(1500),
        architectModel: z.string().refine(isConnectedModel).default(DEFAULT_AGENT_MODEL),
        organizationId: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
    }): Promise<
      { integration: GeneratedIntegrationPayload } | { error: string; errorCode?: AiErrorCode }
    > => {
      const resolvedAuth = await resolveWorkspaceAuthFromServerFn(data.organizationId);
      if (resolvedAuth.error) {
        return { error: resolvedAuth.error, errorCode: "PROVIDER_UNCONFIGURED" };
      }

      try {
        const reply = await completeText({
          model: data.architectModel,
          system: BUILD_INTEGRATION_SYSTEM,
          turns: [{ role: "user", content: data.prompt }],
          jsonMode: true,
          operation: "build_integration",
          auth: resolvedAuth.auth,
        });
        const obj = extractJsonObject(reply);
        if (!obj) {
          return { error: "Could not generate integration specification. Please try again." };
        }

        const validCats: readonly IntegrationCategory[] = [
          "Messaging",
          "Workspace",
          "AI Models",
          "Data & Payments",
          "Developer",
        ];
        const rawCat = asString(obj["category"], "Developer", 30) as IntegrationCategory;
        const category: IntegrationCategory = (validCats as readonly string[]).includes(rawCat)
          ? rawCat
          : "Developer";

        const validAuth = [
          "Bearer Token",
          "API Key",
          "OAuth 2.0",
          "Webhook Secret",
          "None",
        ] as const;
        const rawAuth = asString(obj["authType"], "Bearer Token", 30);
        const authType = (validAuth as readonly string[]).includes(rawAuth)
          ? (rawAuth as GeneratedIntegrationPayload["authType"])
          : "Bearer Token";

        const validMethod = ["GET", "POST", "PUT", "PATCH"] as const;
        const rawMethod = asString(obj["method"], "POST", 10).toUpperCase();
        const method = (validMethod as readonly string[]).includes(rawMethod)
          ? (rawMethod as GeneratedIntegrationPayload["method"])
          : "POST";

        return {
          integration: {
            name: asString(obj["name"], "Custom API Connector", 70),
            service: asString(obj["service"], "HTTP Webhook", 50),
            category,
            authType,
            method,
            endpointTemplate: asString(obj["endpointTemplate"], "https://httpbin.org/post", 300),
            headersJson: asString(
              obj["headersJson"],
              '{\n  "Content-Type": "application/json"\n}',
              1000,
            ),
            payloadTemplate: asString(
              obj["payloadTemplate"],
              '{\n  "event": "ezanaflow.test",\n  "message": "Hello from EzanaFlow"\n}',
              2000,
            ),
            description: asString(obj["description"], "Ready-to-test service connector.", 400),
          },
        };
      } catch (error) {
        const info = describeAiError(error);
        return { error: info.message, errorCode: info.code };
      }
    },
  );

export const runAgentChat = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(1).max(80),
        instructions: z.string().trim().min(1).max(8000),
        model: z.string().refine(isConnectedModel),
        tools: z.array(z.string()).max(10).default([]),
        knowledge: z.string().max(4000).default(""),
        guardrails: z.string().max(1000).default(""),
        turns: z
          .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
          .max(20)
          .default([]),
        message: z.string().trim().min(1).max(4000),
        organizationId: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(
    async ({ data }): Promise<{ reply: string } | { error: string; errorCode?: AiErrorCode }> => {
      const resolvedAuth = await resolveWorkspaceAuthFromServerFn(data.organizationId);
      if (resolvedAuth.error) {
        return { error: resolvedAuth.error, errorCode: "PROVIDER_UNCONFIGURED" };
      }

      const sections: string[] = [
        `You are "${data.name}", an AI agent built on EzanaFlow.`,
        `Primary Instructions:\n${data.instructions}`,
      ];
      if (data.tools.length > 0) {
        sections.push(
          `Configured Tools & Integrations: ${data.tools.join(", ")}. When an action uses one of these tools, explain the exact payload or action clearly.`,
        );
      }
      if (data.knowledge.trim()) {
        sections.push(
          `Business Knowledge Base (use this as ground truth):\n${data.knowledge.trim()}`,
        );
      }
      if (data.guardrails.trim()) {
        sections.push(`Guardrails:\n${data.guardrails.trim()}`);
      }

      const turns: ChatTurn[] = [...data.turns];
      while (turns[0]?.role === "assistant") turns.shift();
      turns.push({ role: "user", content: data.message });

      try {
        const reply = await completeText({
          model: data.model,
          system: sections.join("\n\n"),
          turns,
          operation: "agent_chat",
          auth: resolvedAuth.auth,
        });
        if (!reply) {
          return { error: "The AI model returned an empty answer. Please try again." };
        }
        return { reply };
      } catch (error) {
        const info = describeAiError(error);
        return { error: info.message, errorCode: info.code };
      }
    },
  );

export const runWorkflowAiNode = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        nodeLabel: z.string().trim().min(1).max(80),
        nodeType: z.string().trim().min(1).max(40),
        model: z.string().refine(isConnectedModel).default(DEFAULT_AGENT_MODEL),
        prompt: z.string().max(3000).default(""),
        upstreamInput: z.string().max(6000),
        organizationId: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
    }): Promise<
      { output: string; durationMs: number } | { error: string; errorCode?: AiErrorCode }
    > => {
      const resolvedAuth = await resolveWorkspaceAuthFromServerFn(data.organizationId);
      if (resolvedAuth.error) {
        return { error: resolvedAuth.error, errorCode: "PROVIDER_UNCONFIGURED" };
      }

      const started = Date.now();
      const system = `You are executing step "${data.nodeLabel}" (type: ${data.nodeType}) inside an EzanaFlow automation workflow.
Follow the step instruction carefully and return a clean, concise JSON object representing the step output so downstream workflow steps can consume it.`;
      const userMsg = `Step Instruction:\n${data.prompt || "Process and structure the incoming payload."}\n\nUpstream Input JSON:\n${data.upstreamInput}`;

      try {
        const reply = await completeText({
          model: data.model,
          system,
          turns: [{ role: "user", content: userMsg }],
          jsonMode: true,
          operation: "workflow_node",
          auth: resolvedAuth.auth,
        });
        return {
          output: reply || '{"result":"ok"}',
          durationMs: Date.now() - started,
        };
      } catch (error) {
        const info = describeAiError(error);
        return { error: info.message, errorCode: info.code };
      }
    },
  );

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export const testHttpIntegration = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        url: z.string().trim().url("Enter a valid https:// URL.").max(500),
        method: z.enum(["GET", "POST", "PUT", "PATCH"]).default("POST"),
        headersJson: z.string().max(2000).default("{}"),
        body: z.string().max(4000).default(""),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
    }): Promise<
      { status: number; statusText: string; body: string; durationMs: number } | { error: string }
    > => {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(data.url);
      } catch {
        return { error: "Invalid URL." };
      }

      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        return { error: "Only HTTP and HTTPS endpoints are supported." };
      }
      if (isPrivateOrLocalHostname(parsedUrl.hostname)) {
        return { error: "Requests to localhost or private network addresses are blocked." };
      }

      const headers: Record<string, string> = {};
      try {
        const raw = JSON.parse(data.headersJson || "{}") as unknown;
        if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
          for (const [k, v] of Object.entries(raw)) {
            if (typeof v === "string") headers[k] = v;
          }
        }
      } catch {
        return { error: "Headers must be valid JSON." };
      }

      const started = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(parsedUrl.toString(), {
          method: data.method,
          headers,
          ...(data.method !== "GET" && data.body ? { body: data.body } : {}),
          signal: controller.signal,
        });
        const text = await response.text();
        return {
          status: response.status,
          statusText: response.statusText,
          body: text.slice(0, 4000),
          durationMs: Date.now() - started,
        };
      } catch (err) {
        return {
          error: err instanceof Error ? `Request failed: ${err.message}` : "HTTP request failed.",
        };
      } finally {
        clearTimeout(timer);
      }
    },
  );
