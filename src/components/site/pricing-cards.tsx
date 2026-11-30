import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PLANS, formatCount, formatEtb } from "@/lib/plans";
import { cn } from "@/lib/utils";

export function PricingCards() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
      {PLANS.map((plan) => (
        <article
          key={plan.id}
          className={cn(
            "flex flex-col rounded-2xl border bg-card p-6 shadow-soft",
            plan.highlighted ? "border-primary ring-3 ring-primary/15" : "border-border",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">{plan.name}</h3>
            {plan.highlighted ? (
              <span className="eyebrow rounded-full bg-accent px-2 py-1 text-[0.625rem] text-primary">
                Popular
              </span>
            ) : null}
          </div>
          <p className="mt-4 font-display text-3xl font-semibold tracking-tight">
            {plan.priceEtb === null ? "Custom" : formatEtb(plan.priceEtb)}
          </p>
          <p className="text-sm text-muted-foreground">
            {plan.priceEtb === null ? "tailored to you" : "per month"}
          </p>
          <p className="mt-4 text-sm text-muted-foreground">{plan.summary}</p>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm">
            <li className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-success" />
              {plan.activeAgents === null
                ? "Custom agent limit"
                : `${formatCount(plan.activeAgents)} active ${plan.activeAgents === 1 ? "agent" : "agents"}`}
            </li>
            <li className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-success" />
              {plan.workflowExecutions === null
                ? "Custom execution limit"
                : `${formatCount(plan.workflowExecutions)} workflow executions`}
            </li>
          </ul>
          <Button asChild className="mt-6" variant={plan.highlighted ? "default" : "outline"}>
            {plan.priceEtb === null ? (
              <Link to="/contact">Talk to us</Link>
            ) : (
              <Link to="/register">{plan.priceEtb === 0 ? "Start free" : "Get started"}</Link>
            )}
          </Button>
        </article>
      ))}
    </div>
  );
}
