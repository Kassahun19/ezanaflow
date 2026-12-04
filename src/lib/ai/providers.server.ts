import { GoogleGenAI, type Content } from "@google/genai";

import { findModel, type ConnectedModelId, type ProviderStatusMap } from "../agent-models";

export type ChatTurn = { role: "user" | "assistant"; content: string };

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
    anthropic: Boolean(process.env["ANTHROPIC_API_KEY"]?.trim()),
    deepseek: Boolean(process.env["DEEPSEEK_API_KEY"]?.trim()),
    xai: Boolean(process.env["XAI_API_KEY"]?.trim()),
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

async function viaGemini({ system, turns, jsonMode }: Request): Promise<string> {
  const ai = createGeminiClient();
  const contents: Content[] = turns.map((t) => ({
    role: t.role === "assistant" ? "model" : "user",
    parts: [{ text: t.content }],
  }));

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents,
    config: {
      systemInstruction: system,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  });

  return (response.text ?? "").trim();
}

async function viaOpenAiCompatible(
  endpoint: string,
  apiKey: string | undefined,
  providerName: string,
  envVar: string,
  upstreamModel: string,
  { system, turns, jsonMode }: Request,
): Promise<string> {
  const key = apiKey?.trim();
  if (!key) {
    throw new MissingProviderKeyError(
      providerName,
      envVar,
      `${providerName} requires ${envVar} in Settings > Secrets. Switch the execution model to Gemini 4 Hydrogen to run right now, or add ${envVar}.`,
    );
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: upstreamModel,
      messages: [{ role: "system", content: system }, ...turns],
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${providerName} error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return (data.choices?.[0]?.message?.content ?? "").trim();
}

async function viaAnthropic(
  upstreamModel: string,
  { system, turns }: Request,
): Promise<string> {
  const key = process.env["ANTHROPIC_API_KEY"]?.trim();
  if (!key) {
    throw new MissingProviderKeyError(
      "Anthropic Claude",
      "ANTHROPIC_API_KEY",
      "Anthropic Claude requires ANTHROPIC_API_KEY in Settings > Secrets. Switch the execution model to Gemini 4 Hydrogen to run right now, or add ANTHROPIC_API_KEY.",
    );
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: upstreamModel,
      max_tokens: 4096,
      system,
      messages: turns.map((t) => ({ role: t.role, content: t.content })),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Anthropic error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  return data.content
    ?.filter((c) => c.type === "text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("")
    .trim() ?? "";
}

/** Runs one model call to the end and returns the full reply text. */
export async function completeText(request: Request): Promise<string> {
  const modelMeta = findModel(request.model);
  if (!modelMeta) {
    return viaGemini(request);
  }

  switch (modelMeta.provider) {
    case "gemini":
      return viaGemini(request);
    case "openai":
      return viaOpenAiCompatible(
        "https://api.openai.com/v1/chat/completions",
        process.env["OPENAI_API_KEY"],
        "OpenAI ChatGPT",
        "OPENAI_API_KEY",
        request.model.replace("openai/", ""),
        request,
      );
    case "deepseek":
      return viaOpenAiCompatible(
        "https://api.deepseek.com/chat/completions",
        process.env["DEEPSEEK_API_KEY"],
        "DeepSeek",
        "DEEPSEEK_API_KEY",
        request.model.replace("deepseek/", ""),
        request,
      );
    case "xai":
      return viaOpenAiCompatible(
        "https://api.x.ai/v1/chat/completions",
        process.env["XAI_API_KEY"],
        "xAI Grok",
        "XAI_API_KEY",
        request.model.replace("xai/", ""),
        request,
      );
    case "anthropic":
      return viaAnthropic(request.model.replace("anthropic/", ""), request);
  }
}

/** A message safe to show the user; server details stay in server logs. */
export function describeAiFailure(error: unknown): string {
  if (error instanceof MissingProviderKeyError) {
    return error.message;
  }
  console.error("[ai]", error);
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
      return "The AI provider rejected the API key. Check your key in Settings > Secrets.";
    }
    if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
      return "The AI model hit its rate limit right now. Please try again in a moment.";
    }
    if (msg.includes("NOT_FOUND") || msg.includes("404")) {
      return "The requested AI model endpoint returned not found. Please switch models or try Gemini 4 Hydrogen.";
    }
    return msg.length <= 220 ? msg : "The AI model could not complete the request. Please try again.";
  }
  return "Something went wrong while asking the AI model. Please try again.";
}
