export type ModelFamily = "Gemini" | "ChatGPT" | "Claude" | "DeepSeek" | "Grok";
export type ProviderKey = "gemini" | "openai" | "anthropic" | "deepseek" | "xai";

export type AgentModel = {
  id: string;
  family: ModelFamily;
  provider: ProviderKey;
  label: string;
  note: string;
  connected: boolean;
  envVar: string;
};

export const AGENT_MODELS = [
  {
    id: "google/gemini-4-hydrogen",
    family: "Gemini",
    provider: "gemini",
    label: "Gemini 4 Hydrogen",
    note: "Google. Fast, reliable reasoning for agents, workflows, and multilingual chat.",
    connected: true,
    envVar: "GEMINI_API_KEY",
  },
  {
    id: "openai/gpt-4.1",
    family: "ChatGPT",
    provider: "openai",
    label: "GPT-4.1",
    note: "OpenAI. Flagship instruction following, structured JSON, and tool calling.",
    connected: true,
    envVar: "OPENAI_API_KEY",
  },
  {
    id: "openai/gpt-4o-mini",
    family: "ChatGPT",
    provider: "openai",
    label: "GPT-4o mini",
    note: "OpenAI. Low-latency replies for high-volume support and routing.",
    connected: true,
    envVar: "OPENAI_API_KEY",
  },
  {
    id: "anthropic/claude-sonnet-4-5",
    family: "Claude",
    provider: "anthropic",
    label: "Claude Sonnet 4.5",
    note: "Anthropic. Nuanced writing, policy analysis, and multi-step agent tasks.",
    connected: true,
    envVar: "ANTHROPIC_API_KEY",
  },
  {
    id: "anthropic/claude-haiku-4-5",
    family: "Claude",
    provider: "anthropic",
    label: "Claude Haiku 4.5",
    note: "Anthropic. Crisp, fast responses for classification and triage.",
    connected: true,
    envVar: "ANTHROPIC_API_KEY",
  },
  {
    id: "deepseek/deepseek-chat",
    family: "DeepSeek",
    provider: "deepseek",
    label: "DeepSeek V3",
    note: "DeepSeek. Cost-efficient general reasoning and workflow data mapping.",
    connected: true,
    envVar: "DEEPSEEK_API_KEY",
  },
  {
    id: "deepseek/deepseek-reasoner",
    family: "DeepSeek",
    provider: "deepseek",
    label: "DeepSeek R1",
    note: "DeepSeek. Step-by-step analytical reasoning for complex business rules.",
    connected: true,
    envVar: "DEEPSEEK_API_KEY",
  },
  {
    id: "xai/grok-3",
    family: "Grok",
    provider: "xai",
    label: "Grok 3",
    note: "xAI. Direct, fast operational intelligence and real-time analysis.",
    connected: true,
    envVar: "XAI_API_KEY",
  },
  {
    id: "xai/grok-3-mini",
    family: "Grok",
    provider: "xai",
    label: "Grok 3 Mini",
    note: "xAI. Lightweight fast reasoning for quick automation steps.",
    connected: true,
    envVar: "XAI_API_KEY",
  },
] as const satisfies readonly AgentModel[];

export type ConnectedModelId = (typeof AGENT_MODELS)[number]["id"];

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
