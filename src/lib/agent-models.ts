import type { AiProviderSlug } from "./credentials-registry";

export type ModelFamily = "Gemini" | "ChatGPT" | "Claude" | "Groq" | "OpenRouter";

export type ProviderKey = AiProviderSlug;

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
  // Free-tier Gemini models (work with a free Gemini API key, no upgrade needed)
  {
    id: "google/gemini-4-hydrogen",
    family: "Gemini",
    provider: "gemini",
    tier: "free",
    label: "Gemini 4 Hydrogen",
    note: "Free Gemini API Key model. Fast, reliable reasoning for agents, workflows, and multilingual chat.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },
  {
    id: "google/gemini-3.1-flash-lite",
    family: "Gemini",
    provider: "gemini",
    tier: "free",
    label: "Gemini 3.1 Flash Lite",
    note: "Free Gemini API Key model. Ultra-low-latency replies for classification, routing, and chat.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },

  // OpenAI ChatGPT models
  {
    id: "openai/gpt-4o-mini",
    family: "ChatGPT",
    provider: "openai",
    tier: "paid",
    label: "GPT-4o mini",
    note: "OpenAI API. Low-latency replies for high-volume support and routing.",
    connected: true,
    envVar: "OPENAI_API_KEY",
  },
  {
    id: "openai/gpt-4.1",
    family: "ChatGPT",
    provider: "openai",
    tier: "paid",
    label: "GPT-4.1",
    note: "OpenAI API. Flagship instruction following, structured JSON, and tool calling.",
    connected: true,
    envVar: "OPENAI_API_KEY",
  },

  // Anthropic Claude models
  {
    id: "anthropic/claude-sonnet-4-20250514",
    family: "Claude",
    provider: "anthropic",
    tier: "paid",
    label: "Claude Sonnet 4",
    note: "Anthropic API. Balanced intelligence and structured workflow generation.",
    connected: true,
    envVar: "ANTHROPIC_API_KEY",
  },
  {
    id: "anthropic/claude-3-5-haiku-latest",
    family: "Claude",
    provider: "anthropic",
    tier: "paid",
    label: "Claude 3.5 Haiku",
    note: "Anthropic API. Fast, compact responses for classification and routing.",
    connected: true,
    envVar: "ANTHROPIC_API_KEY",
  },

  // Groq models
  {
    id: "groq/llama-3.3-70b-versatile",
    family: "Groq",
    provider: "groq",
    tier: "free",
    label: "Llama 3.3 70B",
    note: "Groq API. High-speed open-weights reasoning and JSON extraction.",
    connected: true,
    envVar: "GROQ_API_KEY",
  },
  {
    id: "groq/llama-3.1-8b-instant",
    family: "Groq",
    provider: "groq",
    tier: "free",
    label: "Llama 3.1 8B Instant",
    note: "Groq API. Sub-second inference for fast classification steps.",
    connected: true,
    envVar: "GROQ_API_KEY",
  },

  // OpenRouter models
  {
    id: "openrouter/openai/gpt-4o-mini",
    family: "OpenRouter",
    provider: "openrouter",
    tier: "paid",
    label: "GPT-4o mini (OpenRouter)",
    note: "OpenRouter API. Routed access to GPT-4o mini with unified billing.",
    connected: true,
    envVar: "OPENROUTER_API_KEY",
  },
  {
    id: "openrouter/deepseek/deepseek-chat",
    family: "OpenRouter",
    provider: "openrouter",
    tier: "paid",
    label: "DeepSeek Chat (OpenRouter)",
    note: "OpenRouter API. Cost-effective reasoning and code workflow generation.",
    connected: true,
    envVar: "OPENROUTER_API_KEY",
  },
] as const satisfies readonly AgentModel[];

export type ConnectedModelId = string;

export const FREE_MODELS = AGENT_MODELS.filter((m) => m.tier === "free");
export const PAID_MODELS = AGENT_MODELS.filter((m) => m.tier === "paid");

export const DEFAULT_AGENT_MODEL: ConnectedModelId = "google/gemini-4-hydrogen";

export function findModel(id: string): AgentModel | undefined {
  return AGENT_MODELS.find((m) => m.id === id);
}

export function isConnectedModel(id: string): id is ConnectedModelId {
  if (AGENT_MODELS.some((m) => m.id === id && m.connected)) return true;
  // Also allow dynamically discovered models prefixed with provider slug (e.g. "google/gemini-2.5-flash", "openai/gpt-4o", "anthropic/...", "groq/...", "openrouter/...")
  return /^(google|openai|anthropic|groq|openrouter)\/[a-zA-Z0-9._:/-]+$/.test(id);
}

export function inferProviderFromModelId(id: string): ProviderKey {
  const known = findModel(id);
  if (known) return known.provider;
  if (id.startsWith("openai/")) return "openai";
  if (id.startsWith("anthropic/")) return "anthropic";
  if (id.startsWith("groq/")) return "groq";
  if (id.startsWith("openrouter/")) return "openrouter";
  return "gemini";
}

export function formatQualifiedModelId(provider: ProviderKey, rawModelId: string): string {
  const prefix =
    provider === "gemini"
      ? "google/"
      : provider === "openai"
        ? "openai/"
        : provider === "anthropic"
          ? "anthropic/"
          : provider === "groq"
            ? "groq/"
            : "openrouter/";
  if (provider === "openrouter") {
    return rawModelId.startsWith("openrouter/") ? rawModelId : `openrouter/${rawModelId}`;
  }
  return rawModelId.startsWith(prefix) ? rawModelId : `${prefix}${rawModelId}`;
}

export function stripProviderPrefix(provider: ProviderKey, qualifiedId: string): string {
  if (provider === "gemini" && qualifiedId.startsWith("google/")) {
    return qualifiedId.slice("google/".length);
  }
  if (provider === "openai" && qualifiedId.startsWith("openai/")) {
    return qualifiedId.slice("openai/".length);
  }
  if (provider === "anthropic" && qualifiedId.startsWith("anthropic/")) {
    return qualifiedId.slice("anthropic/".length);
  }
  if (provider === "groq" && qualifiedId.startsWith("groq/")) {
    return qualifiedId.slice("groq/".length);
  }
  if (provider === "openrouter" && qualifiedId.startsWith("openrouter/")) {
    return qualifiedId.slice("openrouter/".length);
  }
  return qualifiedId;
}

export function modelLabel(id: string): string {
  const model = findModel(id);
  if (model) return `${model.family} · ${model.label}`;
  const provider = inferProviderFromModelId(id);
  const family =
    provider === "gemini"
      ? "Gemini"
      : provider === "openai"
        ? "ChatGPT"
        : provider === "anthropic"
          ? "Claude"
          : provider === "groq"
            ? "Groq"
            : "OpenRouter";
  return `${family} · ${stripProviderPrefix(provider, id)}`;
}

export type ProviderStatusMap = Record<ProviderKey, boolean>;
