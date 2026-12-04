import { GoogleGenAI, type Content } from "@google/genai";

import { findModel, type ConnectedModelId, type ProviderStatusMap } from "../agent-models";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type AiErrorCode = "CREDITS_EXHAUSTED" | "PROVIDER_UNCONFIGURED" | "UPSTREAM_ERROR";

type Request = {
  model: ConnectedModelId;
  system: string;
  turns: ChatTurn[];
  jsonMode?: boolean;
};

export function getProviderStatus(): ProviderStatusMap {
  return {
    gemini: Boolean(process.env["GEMINI_API_KEY"]?.trim()),
    openai: Boolean(process.env["OPENAI_API_KEY"]?.trim()),
  };
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) {
    throw new MissingProviderKeyError(
      "Gemini",
      "GEMINI_API_KEY",
      "Gemini API key is not configured in Settings > Secrets.",
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

class MissingProviderKeyError extends Error {
  constructor(
    public readonly providerName: string,
    public readonly envVar: string,
    message: string,
  ) {
    super(message);
    this.name = "MissingProviderKeyError";
  }
}

async function viaGemini({ model, system, turns, jsonMode }: Request): Promise<string> {
  const ai = createGeminiClient();
  const geminiModel = model.startsWith("google/") ? model.slice("google/".length) : "gemini-4-hydrogen";
  const contents: Content[] = turns.map((t) => ({
    role: t.role === "assistant" ? "model" : "user",
    parts: [{ text: t.content }],
  }));

  const response = await ai.models.generateContent({
    model: geminiModel,
    contents,
    config: {
      systemInstruction: system,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  });

  return (response.text ?? "").trim();
}

async function viaOpenAi({ model, system, turns, jsonMode }: Request): Promise<string> {
  const key = process.env["OPENAI_API_KEY"]?.trim();
  if (!key) {
    throw new MissingProviderKeyError(
      "OpenAI ChatGPT",
      "OPENAI_API_KEY",
      "OpenAI ChatGPT requires OPENAI_API_KEY in Settings > Secrets. Switch to Gemini 4 Hydrogen or check your secret.",
    );
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: model.replace("openai/", ""),
      messages: [{ role: "system", content: system }, ...turns],
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI ChatGPT error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return (data.choices?.[0]?.message?.content ?? "").trim();
}

/** Runs one model call to the end and returns the full reply text. */
export async function completeText(request: Request): Promise<string> {
  const modelMeta = findModel(request.model);
  if (!modelMeta || modelMeta.provider === "gemini") {
    return viaGemini(request);
  }
  return viaOpenAi(request);
}

export function describeAiError(error: unknown): { message: string; code: AiErrorCode } {
  if (error instanceof MissingProviderKeyError) {
    return { message: error.message, code: "PROVIDER_UNCONFIGURED" };
  }
  console.error("[ai]", error);
  if (error instanceof Error) {
    const msg = error.message;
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
          "Free tier quota or model credits ran out. Upgrade to a paid tier or switch between Gemini and OpenAI models.",
      };
    }
    if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
      return {
        code: "PROVIDER_UNCONFIGURED",
        message: "The AI provider rejected the API key. Check your key in Settings > Secrets.",
      };
    }
    if (msg.includes("NOT_FOUND") || msg.includes("404")) {
      return {
        code: "UPSTREAM_ERROR",
        message: "The requested AI model endpoint returned not found. Please switch models or try Gemini 4 Hydrogen.",
      };
    }
    return {
      code: "UPSTREAM_ERROR",
      message: msg.length <= 220 ? msg : "The AI model could not complete the request. Please try again.",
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
