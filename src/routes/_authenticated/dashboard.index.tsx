import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, CreditCard, ShieldCheck, Users, Workflow } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { PLANS, formatCount, formatEtb } from "@/lib/plans";
import { ROLE_LABELS, workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  component: OverviewPage,
});

function StatCard({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4">
        {icon}
        {label}
      </div>
      <p className="mt-3 font-display text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function OverviewPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  const plan = PLANS.find((p) => p.id === data.organization.plan) ?? PLANS[0]!;
  const firstName = data.fullName.split(" ")[0] || "there";

  return (
    <>
      <p className="eyebrow text-primary">Overview</p>
      <h1 className="mt-2 text-3xl font-semibold">Welcome, {firstName}</h1>
      <p className="mt-2 text-muted-foreground">
        This is the home of {data.organization.name}.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<CreditCard />}
          label="Plan"
          value={plan.name}
          note={plan.priceEtb === null ? "Custom pricing" : `${formatEtb(plan.priceEtb)} per month`}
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

      <h2 className="mt-12 text-xl font-semibold">Your plan includes</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <StatCard
          icon={<Bot />}
          label="Active agents allowed"
          value={plan.activeAgents === null ? "Custom" : formatCount(plan.activeAgents)}
          note="The agent builder is not open yet"
        />
        <StatCard
          icon={<Workflow />}
          label="Workflow executions each month"
          value={plan.workflowExecutions === null ? "Custom" : formatCount(plan.workflowExecutions)}
          note="The workflow studio is not open yet"
        />
      </div>

      <div className="mt-12 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
        <Workflow className="mx-auto size-8 text-brand-violet" />
        <h2 className="mt-4 text-lg font-semibold">Nothing to show yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Your workflows, agents and run history will appear here once the workflow studio
          opens. For now you can set up your profile and workspace name.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/dashboard/settings">Open settings</Link>
        </Button>
      </div>
    </>
  );
}
