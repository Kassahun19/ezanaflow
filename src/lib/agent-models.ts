// The one list of AI models agents can run on. The product never talks to a model
// directly: everything goes through src/lib/ai/providers.server.ts using these ids.
export type AgentModel = {
  id: string;
  family: "ChatGPT" | "Gemini" | "Claude" | "DeepSeek" | "Grok";
  label: string;
  note: string;
  connected: boolean;
};

export const AGENT_MODELS = [
  {
    id: "google/gemini-3.8-flash",
    family: "Gemini",
    label: "Gemini 3.8 Flash",
    note: "Google. Quick replies for everyday questions.",
    connected: true,
  },
  {
    id: "openai/gpt-6-astra",
    family: "ChatGPT",
    label: "GPT-6 Astra",
    note: "OpenAI, the model behind ChatGPT. Careful, well-reasoned answers.",
    connected: true,
  },
  {
    id: "anthropic/claude-sonnet-5-5",
    family: "Claude",
    label: "Claude Sonnet 5.5",
    note: "Anthropic. Strong at long, detailed writing.",
    connected: true,
  },
  {
    id: "anthropic/claude-haiku-5-5",
    family: "Claude",
    label: "Claude Haiku 5.5",
    note: "Anthropic. Short, fast answers.",
    connected: true,
  },
  {
    id: "deepseek",
    family: "DeepSeek",
    label: "DeepSeek",
    note: "Not connected yet. Needs a DeepSeek key.",
    connected: false,
  },
  {
    id: "grok",
    family: "Grok",
    label: "Grok",
    note: "Not connected yet. Needs an xAI key.",
    connected: false,
  },
] as const satisfies readonly AgentModel[];

export type ConnectedModelId = Extract<(typeof AGENT_MODELS)[number], { connected: true }>["id"];

export const DEFAULT_AGENT_MODEL: ConnectedModelId = "google/gemini-3.8-flash";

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
