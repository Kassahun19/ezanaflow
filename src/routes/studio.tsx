import { createFileRoute } from "@tanstack/react-router";
import { Bot, Plug, Workflow } from "lucide-react";
import { useEffect, useState } from "react";

import { SiteLayout } from "@/components/site/site-layout";
import { AgentBuilder } from "@/components/studio/agent-builder";
import { IntegrationsStudio } from "@/components/studio/integrations-studio";
import { WorkflowStudio } from "@/components/studio/workflow-studio";
import { seo } from "@/lib/seo";
import { cn } from "@/lib/utils";

type StudioTab = "agents" | "workflows" | "integrations";

export const Route = createFileRoute("/studio")({
  validateSearch: (search: Record<string, unknown>): { tab?: StudioTab } => {
    const raw = search["tab"];
    if (raw === "agents" || raw === "workflows" || raw === "integrations") {
      return { tab: raw };
    }
    return {};
  },
  head: () =>
    seo(
      "AI Studio — EzanaFlow",
      "Build AI agents, n8n-style workflows, and business integrations manually or with Free and Paid Google Gemini and OpenAI ChatGPT models.",
    ),
  component: StudioPage,
});

function StudioPage() {
  const search = Route.useSearch();
  const [tab, setTab] = useState<StudioTab>(search.tab ?? "agents");

  useEffect(() => {
    if (search.tab) setTab(search.tab);
  }, [search.tab]);

  return (
    <SiteLayout>
      <section className="border-b border-border bg-navy py-10 text-navy-foreground">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 sm:px-6">
          <div>
            <p className="eyebrow text-navy-muted">EzanaFlow AI Studio</p>
            <h1 className="mt-2 text-3xl font-semibold text-balance sm:text-4xl">
              Build AI Agents, Workflows &amp; Integrations
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-navy-muted sm:text-base">
              Create manually or auto-generate using Free and Paid Google Gemini and OpenAI ChatGPT
              models. Test live and export portable JSON.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-navy-border bg-navy-soft p-1">
            {(
              [
                ["agents", "AI Agents", Bot],
                ["workflows", "Workflows", Workflow],
                ["integrations", "Integrations", Plug],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors",
                  tab === id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-navy-muted hover:text-navy-foreground",
                )}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-8 md:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {tab === "agents" ? <AgentBuilder /> : null}
          {tab === "workflows" ? <WorkflowStudio /> : null}
          {tab === "integrations" ? <IntegrationsStudio /> : null}
        </div>
      </section>
    </SiteLayout>
  );
}
