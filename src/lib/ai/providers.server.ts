import { GoogleGenAI, type Content } from "@google/genai";

import {
  inferProviderFromModelId,
  stripProviderPrefix,
  type ConnectedModelId,
  type ProviderStatusMap,
} from "../agent-models";
import { getProviderDefinition, type AiProviderSlug } from "../credentials-registry";
import type { AuthenticatedWorkspaceContext } from "../vault/auth.server";
import { scrubSecretsFromText } from "../vault/crypto.server";
import { getDecryptedProviderSecrets, recordAiUsage } from "../vault/store.server";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type AiErrorCode = "CREDITS_EXHAUSTED" | "PROVIDER_UNCONFIGURED" | "UPSTREAM_ERROR";

export type WorkspaceAiAuth = {
  organizationId: string;
  userId: string;
  ctx?: AuthenticatedWorkspaceContext;
};

type Request = {
  model: ConnectedModelId;
  system: string;
  turns: ChatTurn[];
  jsonMode?: boolean;
  operation?: string;
  auth?: WorkspaceAiAuth | undefined;
};

type ProviderUsageMetrics = {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  usageSource: "provider_reported" | "estimated";
  rateLimitRemaining?: string | null;
};

const ENV_KEY_MAP: Record<AiProviderSlug, readonly string[]> = {
  gemini: [
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "GOOGLE_GENERATIVE_AI_API_KEY",
    "GOOGLE_GEMINI_API_KEY",
    "VITE_GEMINI_API_KEY",
    "VITE_GOOGLE_API_KEY",
  ],
  openai: ["OPENAI_API_KEY", "VITE_OPENAI_API_KEY"],
  anthropic: ["ANTHROPIC_API_KEY"],
  groq: ["GROQ_API_KEY"],
  openrouter: ["OPENROUTER_API_KEY"],
};

function readServerEnv(name: string): string | undefined {
  const fromProcess = process.env[name]?.trim();
  if (fromProcess) return fromProcess;
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const fromMeta = metaEnv?.[name]?.trim();
    if (fromMeta) return fromMeta;
  } catch {
    // Ignore when import.meta.env is unavailable
  }
  return undefined;
}

function readFirstServerEnv(names: readonly string[]): string | undefined {
  for (const name of names) {
    const value = readServerEnv(name);
    if (value) return value;
  }
  return undefined;
}

export function getProviderStatus(): ProviderStatusMap {
  return {
    gemini: Boolean(readFirstServerEnv(ENV_KEY_MAP.gemini)),
    openai: Boolean(readFirstServerEnv(ENV_KEY_MAP.openai)),
    anthropic: Boolean(readFirstServerEnv(ENV_KEY_MAP.anthropic)),
    groq: Boolean(readFirstServerEnv(ENV_KEY_MAP.groq)),
    openrouter: Boolean(readFirstServerEnv(ENV_KEY_MAP.openrouter)),
  };
}

class MissingProviderKeyError extends Error {
  constructor(
    public readonly providerSlug: AiProviderSlug,
    public readonly providerName: string,
    message: string,
  ) {
    super(message);
    this.name = "MissingProviderKeyError";
  }
}

async function resolveProviderApiKey(
  provider: AiProviderSlug,
  auth?: WorkspaceAiAuth | undefined,
): Promise<{ apiKey: string; source: "workspace" | "environment" }> {
  const def = getProviderDefinition(provider);
  const label = def?.name ?? provider;

  if (auth?.organizationId) {
    const stored = await getDecryptedProviderSecrets(auth.organizationId, provider, auth.ctx);
    const savedKey = stored?.secrets["apiKey"]?.trim();
    if (stored && stored.row.connection_status === "connection_failed") {
      throw new MissingProviderKeyError(
        provider,
        label,
        `${label} connection previously failed. Test or update your API key in Settings → API Keys & Secrets → ${label}.`,
      );
    }
    if (savedKey) {
      return { apiKey: savedKey, source: "workspace" };
    }
    const envFallback = readFirstServerEnv(ENV_KEY_MAP[provider]);
    if (envFallback) {
      return { apiKey: envFallback, source: "environment" };
    }
    throw new MissingProviderKeyError(
      provider,
      label,
      `${label} API key is not configured for this workspace. Add it in Settings → API Keys & Secrets → ${label}.`,
    );
  }

  const fromEnv = readFirstServerEnv(ENV_KEY_MAP[provider]);
  if (!fromEnv) {
    throw new MissingProviderKeyError(
      provider,
      label,
      `${label} API key is not configured. Sign in and configure it in Settings → API Keys & Secrets → ${label}.`,
    );
  }
  return { apiKey: fromEnv, source: "environment" };
}

function estimateTokensFromText(
  system: string,
  turns: ChatTurn[],
  output: string,
): ProviderUsageMetrics {
  const inputChars = system.length + turns.reduce((acc, t) => acc + t.content.length, 0);
  const promptTokens = Math.max(1, Math.round(inputChars / 4));
  const completionTokens = Math.max(1, Math.round(output.length / 4));
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    usageSource: "estimated",
  };
}

function estimateCostUsd(
  provider: AiProviderSlug,
  model: string,
  metrics: ProviderUsageMetrics,
): number | null {
  if (!metrics.totalTokens) return null;
  if (provider === "gemini" && (model.includes("hydrogen") || model.includes("flash-lite"))) {
    return 0;
  }
  if (provider === "groq") return 0;
  const inTok = metrics.promptTokens ?? Math.round(metrics.totalTokens * 0.7);
  const outTok = metrics.completionTokens ?? Math.round(metrics.totalTokens * 0.3);
  if (provider === "anthropic") {
    return Number(((inTok * 3 + outTok * 15) / 1_000_000).toFixed(6));
  }
  return Number(((inTok * 0.15 + outTok * 0.6) / 1_000_000).toFixed(6));
}

async function viaGemini(
  req: Request,
  apiKey: string,
): Promise<{ text: string; metrics: ProviderUsageMetrics }> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  const geminiModel = stripProviderPrefix("gemini", req.model) || "gemini-4-hydrogen";
  const contents: Content[] = req.turns.map((t) => ({
    role: t.role === "assistant" ? "model" : "user",
    parts: [{ text: t.content }],
  }));

  const response = await ai.models.generateContent({
    model: geminiModel,
    contents,
    config: {
      systemInstruction: req.system,
      ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  });

  const text = (response.text ?? "").trim();
  const usage = response.usageMetadata;
  const metrics: ProviderUsageMetrics =
    usage && typeof usage.totalTokenCount === "number"
      ? {
          promptTokens: usage.promptTokenCount ?? null,
          completionTokens: usage.candidatesTokenCount ?? null,
          totalTokens: usage.totalTokenCount,
          usageSource: "provider_reported",
        }
      : estimateTokensFromText(req.system, req.turns, text);

  return { text, metrics };
}

async function viaOpenAiCompatible(
  provider: "openai" | "groq" | "openrouter",
  req: Request,
  apiKey: string,
): Promise<{ text: string; metrics: ProviderUsageMetrics }> {
  const endpoint =
    provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : provider === "groq"
        ? "https://api.groq.com/openai/v1/chat/completions"
        : "https://openrouter.ai/api/v1/chat/completions";

  const modelId = stripProviderPrefix(provider, req.model);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (provider === "openrouter") {
    headers["HTTP-Referer"] = "https://ezanaflow.app";
    headers["X-Title"] = "EzanaFlow";
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: modelId,
      messages: [{ role: "system", content: req.system }, ...req.turns],
      ...(req.jsonMode && provider !== "openrouter"
        ? { response_format: { type: "json_object" } }
        : {}),
    }),
  });

  if (!res.ok) {
    const errText = scrubSecretsFromText(await res.text().catch(() => ""), [apiKey]);
    const label = getProviderDefinition(provider)?.name ?? provider;
    throw new Error(`${label} error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const text = (data.choices?.[0]?.message?.content ?? "").trim();
  const rateLimitRemaining = res.headers.get("x-ratelimit-remaining-requests");

  const metrics: ProviderUsageMetrics =
    data.usage && typeof data.usage.total_tokens === "number"
      ? {
          promptTokens: data.usage.prompt_tokens ?? null,
          completionTokens: data.usage.completion_tokens ?? null,
          totalTokens: data.usage.total_tokens,
          usageSource: "provider_reported",
          ...(rateLimitRemaining ? { rateLimitRemaining } : {}),
        }
      : {
          ...estimateTokensFromText(req.system, req.turns, text),
          ...(rateLimitRemaining ? { rateLimitRemaining } : {}),
        };

  return { text, metrics };
}

async function viaAnthropic(
  req: Request,
  apiKey: string,
): Promise<{ text: string; metrics: ProviderUsageMetrics }> {
  const modelId = stripProviderPrefix("anthropic", req.model);
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: modelId,
      max_tokens: 4096,
      system: req.system,
      messages: req.turns.map((t) => ({ role: t.role, content: t.content })),
    }),
  });

  if (!res.ok) {
    const errText = scrubSecretsFromText(await res.text().catch(() => ""), [apiKey]);
    throw new Error(`Anthropic Claude error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
  };

  const text = (data.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("")
    .trim();

  const rateLimitRemaining = res.headers.get("anthropic-ratelimit-requests-remaining");
  const metrics: ProviderUsageMetrics =
    data.usage && typeof data.usage.input_tokens === "number"
      ? {
          promptTokens: data.usage.input_tokens,
          completionTokens: data.usage.output_tokens ?? 0,
          totalTokens: data.usage.input_tokens + (data.usage.output_tokens ?? 0),
          usageSource: "provider_reported",
          ...(rateLimitRemaining ? { rateLimitRemaining } : {}),
        }
      : {
          ...estimateTokensFromText(req.system, req.turns, text),
          ...(rateLimitRemaining ? { rateLimitRemaining } : {}),
        };

  return { text, metrics };
}

/** Runs one model call to the end and returns the full reply text. */
export async function completeText(request: Request): Promise<string> {
  const provider = inferProviderFromModelId(request.model);
  let resolvedApiKey = "";

  try {
    const resolved = await resolveProviderApiKey(provider, request.auth);
    resolvedApiKey = resolved.apiKey;

    const result =
      provider === "gemini"
        ? await viaGemini(request, resolvedApiKey)
        : provider === "anthropic"
          ? await viaAnthropic(request, resolvedApiKey)
          : await viaOpenAiCompatible(provider, request, resolvedApiKey);

    if (request.auth?.organizationId) {
      const usageEntry: Parameters<typeof recordAiUsage>[0] = {
        organizationId: request.auth.organizationId,
        userId: request.auth.userId,
        provider,
        model: request.model,
        operation: request.operation ?? "completion",
        status: "success",
        promptTokens: result.metrics.promptTokens,
        completionTokens: result.metrics.completionTokens,
        totalTokens: result.metrics.totalTokens,
        estimatedCostUsd: estimateCostUsd(provider, request.model, result.metrics),
        usageSource: result.metrics.usageSource,
      };
      if (result.metrics.rateLimitRemaining)
        usageEntry.rateLimitRemaining = result.metrics.rateLimitRemaining;
      if (request.auth.ctx) usageEntry.ctx = request.auth.ctx;

      await recordAiUsage(usageEntry).catch(() => undefined);
    }

    return result.text;
  } catch (err) {
    if (request.auth?.organizationId) {
      const safeMsg = scrubSecretsFromText(
        err instanceof Error ? err.message : "AI call failed",
        resolvedApiKey ? [resolvedApiKey] : [],
      );
      const errorEntry: Parameters<typeof recordAiUsage>[0] = {
        organizationId: request.auth.organizationId,
        userId: request.auth.userId,
        provider,
        model: request.model,
        operation: request.operation ?? "completion",
        status: "error",
        usageSource: "estimated",
        errorMessage: safeMsg,
      };
      if (request.auth.ctx) errorEntry.ctx = request.auth.ctx;

      await recordAiUsage(errorEntry).catch(() => undefined);
    }
    throw err;
  }
}

export function describeAiError(error: unknown): { message: string; code: AiErrorCode } {
  if (error instanceof MissingProviderKeyError) {
    return { message: error.message, code: "PROVIDER_UNCONFIGURED" };
  }
  const safeRaw =
    error instanceof Error ? scrubSecretsFromText(error.message) : "Unknown AI provider error";
  console.error("[ai]", safeRaw);

  if (error instanceof Error) {
    const msg = scrubSecretsFromText(error.message);
    const lower = msg.toLowerCase();
    if (
      msg.includes("429") ||
      msg.includes("RESOURCE_EXHAUSTED") ||
      lower.includes("insufficient_quota") ||
      lower.includes("rate limit") ||
      lower.includes("quota") ||
      lower.includes("credit") ||
      lower.includes("billing")
    ) {
      return {
        code: "CREDITS_EXHAUSTED",
        message:
          "Provider quota or rate limit was reached. Switch to another configured model or check your API key billing tier in Settings → API Keys & Secrets.",
      };
    }
    if (
      msg.includes("401") ||
      msg.includes("403") ||
      msg.includes("PERMISSION_DENIED") ||
      msg.includes("API_KEY_INVALID") ||
      lower.includes("invalid_api_key") ||
      lower.includes("incorrect api key") ||
      lower.includes("api key not valid") ||
      lower.includes("authentication_error")
    ) {
      return {
        code: "PROVIDER_UNCONFIGURED",
        message:
          "The AI provider rejected the API key. Check and re-test your key in Settings → API Keys & Secrets.",
      };
    }
    if (msg.includes("NOT_FOUND") || msg.includes("404")) {
      return {
        code: "UPSTREAM_ERROR",
        message:
          "The requested AI model endpoint was not found. Select another available model in Settings → API Keys & Secrets.",
      };
    }
    return {
      code: "UPSTREAM_ERROR",
      message:
        msg.length <= 220 ? msg : "The AI model could not complete the request. Please try again.",
    };
  }
  return {
    code: "UPSTREAM_ERROR",
    message: "Something went wrong while asking the AI model. Please try again.",
  };
}

/** A message safe to show the user; server details stay in server logs. */
export function describeAiFailure(error: unknown): string {
  return describeAiError(error).message;
}
