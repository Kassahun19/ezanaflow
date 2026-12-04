import { describe, expect, it } from "vitest";

import { AGENT_MODELS, FREE_MODELS, PAID_MODELS, isConnectedModel } from "@/lib/agent-models";
import {
  agentFormSchema,
  canBuildAgents,
  canTurnOnAgent,
  parseAgentDraft,
} from "@/lib/agent-rules";

describe("active agent limit per plan", () => {
  it("allows 1 active agent on Free and blocks the second", () => {
    expect(canTurnOnAgent("free", 0)).toBe(true);
    expect(canTurnOnAgent("free", 1)).toBe(false);
  });
  it("allows 3 on Starter, 10 on Pro and 30 on Business", () => {
    expect(canTurnOnAgent("starter", 2)).toBe(true);
    expect(canTurnOnAgent("starter", 3)).toBe(false);
    expect(canTurnOnAgent("pro", 9)).toBe(true);
    expect(canTurnOnAgent("pro", 10)).toBe(false);
    expect(canTurnOnAgent("business", 29)).toBe(true);
    expect(canTurnOnAgent("business", 30)).toBe(false);
  });
  it("treats an unknown plan as Free", () => {
    expect(canTurnOnAgent("mystery", 1)).toBe(false);
  });
});

describe("who can build agents", () => {
  it("lets owners, admins, developers and editors build", () => {
    for (const role of ["owner", "admin", "developer", "editor"])
      expect(canBuildAgents(role)).toBe(true);
  });
  it("does not let viewers or billing managers build", () => {
    for (const role of ["viewer", "billing_manager"]) expect(canBuildAgents(role)).toBe(false);
  });
});

describe("agent models", () => {
  it("offers Free Gemini API key models and OpenAI ChatGPT models", () => {
    const connected = new Set(AGENT_MODELS.filter((m) => m.connected).map((m) => m.family));
    expect([...connected].sort()).toEqual(["ChatGPT", "Claude", "Gemini", "Groq", "OpenRouter"]);
    expect(FREE_MODELS.length).toBeGreaterThanOrEqual(2);
    expect(PAID_MODELS.length).toBeGreaterThanOrEqual(2);
  });
  it("supports Free Gemini and OpenAI model IDs and rejects unknown model ids", () => {
    expect(isConnectedModel("google/gemini-4-hydrogen")).toBe(true);
    expect(isConnectedModel("google/gemini-3.1-flash-lite")).toBe(true);
    expect(isConnectedModel("openai/gpt-4.1")).toBe(true);
    expect(isConnectedModel("openai/gpt-4o-mini")).toBe(true);
    expect(isConnectedModel("unknown/model")).toBe(false);
    const form = {
      name: "A",
      description: "",
      instructions: "Help.",
      greeting: "",
      model: "unknown/model",
    };
    expect(agentFormSchema.safeParse(form).success).toBe(false);
  });
});

describe("AI drafts", () => {
  it("reads a draft wrapped in extra text", () => {
    const draft = parseAgentDraft(
      'Here you go:\n```json\n{"name":"Shop helper","description":"Answers orders","instructions":"You help customers.","greeting":"Selam!"}\n```',
    );
    expect(draft).toEqual({
      name: "Shop helper",
      description: "Answers orders",
      instructions: "You help customers.",
      greeting: "Selam!",
    });
  });
  it("rejects a reply with no instructions or no JSON", () => {
    expect(parseAgentDraft('{"name":"X"}')).toBeNull();
    expect(parseAgentDraft("Sorry, I cannot.")).toBeNull();
  });
});
