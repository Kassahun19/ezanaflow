import {
  AGENT_STARTER_TEMPLATES,
  INTEGRATION_STARTER_TEMPLATES,
  WORKFLOW_STARTER_TEMPLATES,
} from "./studio-templates";
import type {
  AgentMessageItem,
  StudioAgent,
  StudioIntegration,
  StudioWorkflow,
} from "./studio-types";

const STORAGE_KEYS = {
  agents: "ezanaflow:studio:agents:v1",
  workflows: "ezanaflow:studio:workflows:v1",
  integrations: "ezanaflow:studio:integrations:v1",
  chats: "ezanaflow:studio:chats:v1",
} as const;

export function makeId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function readJson<T>(key: string, fallback: () => T): T {
  if (typeof window === "undefined") return fallback();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const seed = fallback();
      window.localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadStudioAgents(): StudioAgent[] {
  return readJson<StudioAgent[]>(STORAGE_KEYS.agents, () =>
    AGENT_STARTER_TEMPLATES.map((tpl, idx) => ({
      ...tpl,
      id: `agent_starter_${idx + 1}`,
      updatedAt: nowIso(),
    })),
  );
}

export function saveStudioAgents(agents: StudioAgent[]): void {
  writeJson(STORAGE_KEYS.agents, agents);
}

export function loadStudioWorkflows(): StudioWorkflow[] {
  return readJson<StudioWorkflow[]>(STORAGE_KEYS.workflows, () =>
    WORKFLOW_STARTER_TEMPLATES.map((tpl, idx) => ({
      ...tpl,
      id: `wf_starter_${idx + 1}`,
      updatedAt: nowIso(),
    })),
  );
}

export function saveStudioWorkflows(workflows: StudioWorkflow[]): void {
  writeJson(STORAGE_KEYS.workflows, workflows);
}

export function loadStudioIntegrations(): StudioIntegration[] {
  return readJson<StudioIntegration[]>(STORAGE_KEYS.integrations, () =>
    INTEGRATION_STARTER_TEMPLATES.map((tpl, idx) => ({
      ...tpl,
      id: `int_starter_${idx + 1}`,
      updatedAt: nowIso(),
    })),
  );
}

export function saveStudioIntegrations(integrations: StudioIntegration[]): void {
  writeJson(STORAGE_KEYS.integrations, integrations);
}

export function loadAgentChats(): Record<string, AgentMessageItem[]> {
  return readJson<Record<string, AgentMessageItem[]>>(STORAGE_KEYS.chats, () => ({}));
}

export function saveAgentChats(chats: Record<string, AgentMessageItem[]>): void {
  writeJson(STORAGE_KEYS.chats, chats);
}

/** Exports an EzanaFlow workflow into an n8n-compatible workflow JSON document. */
export function exportWorkflowToN8nJson(workflow: StudioWorkflow): string {
  const nameById = new Map(workflow.nodes.map((n) => [n.id, n.label]));
  const connections: Record<string, { main: Array<Array<{ node: string; type: "main"; index: number }>> }> = {};

  for (const edge of workflow.edges) {
    const fromName = nameById.get(edge.from);
    const toName = nameById.get(edge.to);
    if (!fromName || !toName) continue;
    if (!connections[fromName]) {
      connections[fromName] = { main: [[]] };
    }
    connections[fromName]!.main[0]!.push({ node: toName, type: "main", index: 0 });
  }

  const n8nPayload = {
    name: workflow.name,
    active: workflow.status === "active",
    nodes: workflow.nodes.map((node, index) => ({
      id: node.id,
      name: node.label,
      type: `ezanaflow.${node.type}`,
      typeVersion: 1,
      position: [Math.round(node.x * 10), Math.round(node.y * 6)],
      parameters: {
        ...node.settings,
        ...(node.model ? { model: node.model } : {}),
        ...(node.prompt ? { prompt: node.prompt } : {}),
        ...(node.condition ? { condition: node.condition } : {}),
        ...(node.endpoint ? { endpoint: node.endpoint } : {}),
      },
      ...(index === 0 ? { webhookId: `${workflow.id}-trigger` } : {}),
    })),
    connections,
    meta: {
      exportedFrom: "EzanaFlow",
      description: workflow.description,
    },
  };

  return JSON.stringify(n8nPayload, null, 2);
}
