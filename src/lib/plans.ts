// Plan prices and limits from the product brief. Whole Birr only: never store fractional
// currency as a float. These move to an admin-editable table when billing is built.
export type Plan = {
  id: "free" | "starter" | "pro" | "business" | "enterprise";
  name: string;
  priceEtb: number | null;
  activeAgents: number | null;
  workflowExecutions: number | null;
  summary: string;
  highlighted?: true;
};

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Free",
    priceEtb: 0,
    activeAgents: 1,
    workflowExecutions: 100,
    summary: "Learn the basics and run your first automation.",
  },
  {
    id: "starter",
    name: "Starter",
    priceEtb: 200,
    activeAgents: 3,
    workflowExecutions: 1000,
    summary: "For individuals and small shops automating daily tasks.",
  },
  {
    id: "pro",
    name: "Pro",
    priceEtb: 500,
    activeAgents: 10,
    workflowExecutions: 5000,
    summary: "For growing teams running automations every day.",
    highlighted: true,
  },
  {
    id: "business",
    name: "Business",
    priceEtb: 1500,
    activeAgents: 30,
    workflowExecutions: 20000,
    summary: "For organizations with many agents and heavy workloads.",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceEtb: null,
    activeAgents: null,
    workflowExecutions: null,
    summary: "Custom pricing and limits for large institutions.",
  },
];

export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

export function formatEtb(amount: number): string {
  return `ETB ${formatCount(amount)}`;
}

// Messages all agents in one workspace may answer per day (UTC), on every plan, so AI
// usage is never unlimited. Moves to the admin-editable table with the other limits.
export const DAILY_AGENT_MESSAGES = 100;
