import { describe, expect, it } from "vitest";

import { PLANS, formatEtb } from "@/lib/plans";

const plan = (id: string) => PLANS.find((p) => p.id === id);

describe("plans", () => {
  it("Free is ETB 0 with 1 agent and 100 executions", () => {
    expect(plan("free")).toMatchObject({ priceEtb: 0, activeAgents: 1, workflowExecutions: 100 });
  });
  it("Starter is ETB 200 with 3 agents and 1,000 executions", () => {
    expect(plan("starter")).toMatchObject({
      priceEtb: 200,
      activeAgents: 3,
      workflowExecutions: 1000,
    });
  });
  it("Pro is ETB 500 with 10 agents and 5,000 executions", () => {
    expect(plan("pro")).toMatchObject({
      priceEtb: 500,
      activeAgents: 10,
      workflowExecutions: 5000,
    });
  });
  it("Business is ETB 1,500 with 30 agents and 20,000 executions", () => {
    expect(plan("business")).toMatchObject({
      priceEtb: 1500,
      activeAgents: 30,
      workflowExecutions: 20000,
    });
  });
  it("Enterprise has custom pricing and limits", () => {
    expect(plan("enterprise")).toMatchObject({
      priceEtb: null,
      activeAgents: null,
      workflowExecutions: null,
    });
  });
  it("formats prices in Birr", () => {
    expect(formatEtb(1500)).toBe("ETB 1,500");
  });
});
