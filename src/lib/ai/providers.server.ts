import {
  GatewayError,
  streamChatCompletion,
  streamMessage,
  streamResponse,
} from "@lovable.dev/ai-gateway";

import type { ConnectedModelId } from "../agent-models";

// The single provider layer: every model call in the product goes through completeText.
export type ChatTurn = { role: "user" | "assistant"; content: string };

type Request = { model: ConnectedModelId; system: string; turns: ChatTurn[] };

async function viaResponses(model: "openai/gpt-6-astra", { system, turns }: Request) {
  const stream = await streamResponse({
    model,
    instructions: system,
    input: turns.map((t) =>
      t.role === "assistant"
        ? { role: "assistant" as const, content: [{ type: "output_text" as const, text: t.content }] }
        : { role: "user" as const, content: t.content },
    ),
  });
  let text = "";
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
  }
  return text;
}

async function viaChat(model: "google/gemini-3.8-flash", { system, turns }: Request) {
  const stream = await streamChatCompletion({
    model,
    messages: [{ role: "system" as const, content: system }, ...turns],
  });
  let text = "";
  for await (const chunk of stream) {
    const piece = chunk.choices[0]?.delta?.content;
    if (typeof piece === "string") text += piece;
  }
  return text;
}

async function viaMessages(
  model: "anthropic/claude-sonnet-5-5" | "anthropic/claude-haiku-5-5",
  { system, turns }: Request,
) {
  const payload = { max_tokens: 4096, system, messages: turns };
  const stream =
    model === "anthropic/claude-sonnet-5-5"
      ? await streamMessage({ model: "anthropic/claude-sonnet-5-5", ...payload })
      : await streamMessage({ model: "anthropic/claude-haiku-5-5", ...payload });
  let text = "";
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") text += event.delta.text;
  }
  return text;
}

/** Runs one model call to the end and returns the full reply text. */
export async function completeText(request: Request): Promise<string> {
  switch (request.model) {
    case "openai/gpt-6-astra":
      return viaResponses(request.model, request);
    case "google/gemini-3.8-flash":
      return viaChat(request.model, request);
    case "anthropic/claude-sonnet-5-5":
    case "anthropic/claude-haiku-5-5":
      return viaMessages(request.model, request);
  }
}

/** A message safe to show the person; details stay in the server log. */
export function describeAiFailure(error: unknown): string {
  if (error instanceof GatewayError) {
    console.error("[ai]", JSON.stringify(error.toJSON()));
    if (error.code === "payment_required") return "AI credits have run out for this app. Please try again later.";
    if (error.code === "rate_limited") return "The AI model is busy right now. Please try again in a moment.";
    return "The AI model could not answer. Please try again.";
  }
  console.error("[ai]", error);
  return "Something went wrong while asking the AI model. Please try again.";
}
