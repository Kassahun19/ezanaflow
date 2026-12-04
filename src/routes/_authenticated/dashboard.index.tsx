import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, CreditCard, Plug, ShieldCheck, Users, Workflow, Zap } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { PLANS, formatCount, formatEtb } from "@/lib/plans";
import {
  CREDITS_CHANGED_EVENT,
  loadFreeCreditsState,
  loadStudioAgents,
  loadStudioIntegrations,
  loadStudioWorkflows,
  type FreeCreditsState,
} from "@/lib/studio-store";
import { ROLE_LABELS, workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  component: OverviewPage,
});

function StatCard({
  icon,
  label,
  value,
  note,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4">
        {icon}
        {label}
      </div>
      <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function OverviewPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  const plan = PLANS.find((p) => p.id === data.organization.plan) ?? PLANS[0]!;
  const firstName = data.fullName.split(" ")[0] || "there";

  const [counts, setCounts] = useState({ agents: 0, workflows: 0, integrations: 0 });
  const [credits, setCredits] = useState<FreeCreditsState>(() => loadFreeCreditsState());

  useEffect(() => {
    setCounts({
      agents: loadStudioAgents().length,
      workflows: loadStudioWorkflows().length,
      integrations: loadStudioIntegrations().length,
    });
    setCredits(loadFreeCreditsState());

    const onChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<FreeCreditsState>).detail;
      setCredits(detail ?? loadFreeCreditsState());
    };
    window.addEventListener(CREDITS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(CREDITS_CHANGED_EVENT, onChanged);
  }, []);

  const remainingCredits = Math.max(0, credits.limit - credits.used);

  return (
    <>
      <p className="eyebrow text-primary">Overview</p>
      <h1 className="mt-2 text-3xl font-semibold">Welcome, {firstName}</h1>
      <p className="mt-2 text-muted-foreground">This is the home of {data.organization.name}.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<CreditCard />}
          label="Plan"
          value={plan.name}
          note={plan.priceEtb === null ? "Custom pricing" : `${formatEtb(plan.priceEtb)} per month`}
        />
        <StatCard
          icon={<Zap />}
          label="Daily AI credits"
          value={`${formatCount(remainingCredits)} left`}
          note={`${formatCount(credits.used)} of ${formatCount(credits.limit)} used today`}
        />
        <StatCard
          icon={<Users />}
          label="Team members"
          value={formatCount(data.memberCount)}
          note="People in this workspace"
        />
        <StatCard
          icon={<ShieldCheck />}
          label="Your role"
          value={ROLE_LABELS[data.role]}
          note="What you can do here"
        />
      </div>

      <h2 className="mt-12 text-xl font-semibold">Workspace Studio</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Bot className="size-4 text-primary" /> AI Agents
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tabular-nums">
              {formatCount(counts.agents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Plan cap:{" "}
              {plan.activeAgents === null ? "Custom" : `${formatCount(plan.activeAgents)} active`}
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="mt-4 justify-between">
            <Link to="/dashboard/agents">
              Open Agent Builder <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Workflow className="size-4 text-primary" /> Workflows
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tabular-nums">
              {formatCount(counts.workflows)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Monthly limit:{" "}
              {plan.workflowExecutions === null
                ? "Custom"
                : `${formatCount(plan.workflowExecutions)} runs`}
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="mt-4 justify-between">
            <Link to="/dashboard/workflows">
              Open Workflow Studio <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Plug className="size-4 text-primary" /> Integrations
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tabular-nums">
              {formatCount(counts.integrations)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Telegram, Google Workspace, Chapa &amp; REST APIs
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="mt-4 justify-between">
            <Link to="/dashboard/integrations">
              Open Integrations <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </>
  );
}
