import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  CreditCard,
  DollarSign,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { workspaceUsageQuery } from "@/lib/credentials-client";
import { getProviderDefinition } from "@/lib/credentials-registry";
import { PLANS, formatCount, formatEtb } from "@/lib/plans";
import { workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/settings/billing")({
  head: () => ({
    meta: [{ title: "Usage & Billing — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: UsageBillingSettingsPage,
});

function formatTs(iso: string | null): string {
  if (!iso) return "No requests yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "No requests yet";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function UsageBillingSettingsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  const usageQuery = useQuery(workspaceUsageQuery(data.organization.id));
  const plan = PLANS.find((p) => p.id === data.organization.plan) ?? PLANS[0]!;
  const usage = usageQuery.data?.usage;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Usage &amp; Billing</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor real AI provider requests, token telemetry, rate limits, and your workspace
            subscription plan.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/pricing">
            Compare plans <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CreditCard className="size-4 text-primary" /> Current Workspace Plan
            </p>
            <p className="mt-2 font-display text-2xl font-semibold">
              {plan.name}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                ·{" "}
                {plan.priceEtb === null ? "Custom pricing" : `${formatEtb(plan.priceEtb)} / month`}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Active agents limit:{" "}
              {plan.activeAgents === null ? "Custom" : formatCount(plan.activeAgents)} · Monthly
              workflow executions:{" "}
              {plan.workflowExecutions === null ? "Custom" : formatCount(plan.workflowExecutions)}
            </p>
          </div>
          <Button asChild size="sm">
            <Link to="/contact">Contact billing</Link>
          </Button>
        </div>
      </section>

      {usageQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : usage ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="size-4 text-primary" /> API Requests
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
                {formatCount(usage.totalRequests)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {formatCount(usage.failedRequests)} failed
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="size-4 text-primary" /> Provider Tokens
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
                {formatCount(usage.providerReportedTokens + usage.estimatedTokens)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {formatCount(usage.providerReportedTokens)} reported ·{" "}
                {formatCount(usage.estimatedTokens)} estimated
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <DollarSign className="size-4 text-primary" /> Estimated API Cost
              </div>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums">
                ${usage.estimatedCostUsd.toFixed(4)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Approximate USD across metered models
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="size-4 text-primary" /> Last API Request
              </div>
              <p className="mt-2 text-base font-semibold tabular-nums">
                {formatTs(usage.lastApiRequestAt)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Recorded from live workspace runs
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <h3 className="text-base font-semibold">Usage by AI Provider</h3>
            {usage.byProvider.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                No AI API calls have been logged for this workspace yet. Run the AI Agent Builder or
                AI Workflow Auto-Builder to inspect real token counts and rate limits.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Provider</th>
                      <th className="py-2 pr-4 font-medium">Requests</th>
                      <th className="py-2 pr-4 font-medium">Failed</th>
                      <th className="py-2 pr-4 font-medium">Tokens</th>
                      <th className="py-2 pr-4 font-medium">Source</th>
                      <th className="py-2 pr-4 font-medium">Rate Limit</th>
                      <th className="py-2 font-medium">Last Request</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usage.byProvider.map((row) => (
                      <tr key={row.provider} className="border-b border-border/60 last:border-b-0">
                        <td className="py-2.5 pr-4 font-medium">
                          {getProviderDefinition(row.provider)?.name ?? row.provider}
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums">{formatCount(row.requests)}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{formatCount(row.failed)}</td>
                        <td className="py-2.5 pr-4 tabular-nums">{formatCount(row.tokens)}</td>
                        <td className="py-2.5 pr-4 text-muted-foreground">
                          {row.usageSource === "provider_reported"
                            ? "Provider reported"
                            : row.usageSource === "mixed"
                              ? "Reported + estimated"
                              : "Estimated"}
                        </td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-muted-foreground">
                          {row.rateLimitRemaining ? `${row.rateLimitRemaining} left` : "—"}
                        </td>
                        <td className="py-2.5 tabular-nums text-muted-foreground">
                          {formatTs(row.lastRequestAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {usage.recentLogs.length > 0 ? (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
              <h3 className="text-base font-semibold">Recent AI Requests</h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Time</th>
                      <th className="py-2 pr-4 font-medium">Operation</th>
                      <th className="py-2 pr-4 font-medium">Model</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium">Tokens</th>
                      <th className="py-2 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usage.recentLogs.map((log) => (
                      <tr key={log.id} className="border-b border-border/60 last:border-b-0">
                        <td className="py-2 pr-4 tabular-nums text-muted-foreground">
                          {formatTs(log.createdAt)}
                        </td>
                        <td className="py-2 pr-4">{log.operation}</td>
                        <td className="py-2 pr-4 font-mono">{log.model}</td>
                        <td className="py-2 pr-4">
                          {log.status === "success" ? (
                            <span className="text-success">Success</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-destructive">
                              <AlertTriangle className="size-3" /> Failed
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-4 tabular-nums">
                          {log.totalTokens !== null ? (
                            <>
                              {formatCount(log.totalTokens)}{" "}
                              <span className="text-muted-foreground">
                                ({log.usageSource === "provider_reported" ? "actual" : "est."})
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="max-w-xs truncate py-2 text-muted-foreground">
                          {log.errorMessage || "Completed"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
