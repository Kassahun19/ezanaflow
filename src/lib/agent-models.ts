export type ModelFamily = "Gemini" | "ChatGPT";

export type ProviderKey = "gemini" | "openai";

export type ModelTier = "free" | "paid";

export type AgentModel = {
  id: string;
  family: ModelFamily;
  provider: ProviderKey;
  tier: ModelTier;
  label: string;
  note: string;
  connected: boolean;
  envVar: string;
};

export const AGENT_MODELS = [
  // Free-tier Gemini models
  {
    id: "google/gemini-4-hydrogen",
    family: "Gemini",
    provider: "gemini",
    tier: "free",
    label: "Gemini 4 Hydrogen",
    note: "Google Free Tier. Fast, reliable reasoning for agents, workflows, and multilingual chat.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },
  {
    id: "google/gemini-3.1-flash-lite",
    family: "Gemini",
    provider: "gemini",
    tier: "free",
    label: "Gemini 3.1 Flash Lite",
    note: "Google Free Tier. Ultra-low-latency replies for classification, routing, and chat.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },

  // Paid-tier Gemini & OpenAI models
  {
    id: "google/gemini-4-neon",
    family: "Gemini",
    provider: "gemini",
    tier: "paid",
    label: "Gemini 4 Neon",
    note: "Google Paid Tier. High-capability model for coding, STEM, and multi-step agent tools.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },
  {
    id: "google/gemini-4-carbon",
    family: "Gemini",
    provider: "gemini",
    tier: "paid",
    label: "Gemini 4 Carbon",
    note: "Google Paid Tier. Deepest reasoning for complex workflows, architecture, and audits.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },
  {
    id: "google/gemini-4-argon",
    family: "Gemini",
    provider: "gemini",
    tier: "paid",
    label: "Gemini 4 Argon",
    note: "Google Paid Tier. Balanced reasoning depth and speed for production automations.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },
  {
    id: "openai/gpt-4.1",
    family: "ChatGPT",
    provider: "openai",
    tier: "paid",
    label: "GPT-4.1",
    note: "OpenAI Paid API. Flagship instruction following, structured JSON, and tool calling.",
    connected: true,
    envVar: "OPENAI_API_KEY",
  },
  {
    id: "openai/gpt-4o-mini",
    family: "ChatGPT",
    provider: "openai",
    tier: "paid",
    label: "GPT-4o mini",
    note: "OpenAI Paid API. Low-latency replies for high-volume support and routing.",
    connected: true,
    envVar: "OPENAI_API_KEY",
  },
] as const satisfies readonly AgentModel[];

export type ConnectedModelId = (typeof AGENT_MODELS)[number]["id"];

export const FREE_MODELS = AGENT_MODELS.filter((m) => m.tier === "free");
export const PAID_MODELS = AGENT_MODELS.filter((m) => m.tier === "paid");

export const DEFAULT_AGENT_MODEL: ConnectedModelId = "google/gemini-4-hydrogen";

export function findModel(id: string): AgentModel | undefined {
  return AGENT_MODELS.find((m) => m.id === id);
}

export function isConnectedModel(id: string): id is ConnectedModelId {
  return AGENT_MODELS.some((m) => m.id === id && m.connected);
}

export function modelLabel(id: string): string {
  const model = findModel(id);
  return model ? `${model.family} · ${model.label}` : id;
}

export type ProviderStatusMap = Record<ProviderKey, boolean>;
