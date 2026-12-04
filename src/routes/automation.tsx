import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, GitBranch, History, RefreshCcw, TimerReset } from "lucide-react";

import { CtaBand, FeatureCard, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { WorkflowStudio } from "@/components/studio/workflow-studio";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";
import { NODE_CATEGORIES } from "@/lib/site-content";

export const Route = createFileRoute("/automation")({
  head: () =>
    seo(
      "Workflow Automation — EzanaFlow",
      "Draw n8n-style workflows on a canvas or generate entire automations with AI, then run and export them.",
    ),
  component: AutomationPage,
});

function AutomationPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Workflow Automation"
        title="Draw the work once. Or let AI build the workflow for you."
        lead="Connect triggers, AI agents, logic branches, and business integrations on a visual canvas. Execute steps live and export n8n-compatible JSON."
      >
        <Button asChild size="lg">
          <Link to="/studio" search={{ tab: "workflows" }}>
            Open Workflow Studio <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="border-navy-border bg-transparent text-navy-foreground hover:bg-navy-soft hover:text-navy-foreground"
        >
          <Link to="/register">Create workspace</Link>
        </Button>
      </PageHero>

      <Section
        eyebrow="Live Studio"
        title="Build, arrange, and execute workflows"
        lead="Describe an automation to generate a full node graph with AI, drag nodes to rearrange, or run every step live."
      >
        <WorkflowStudio />
      </Section>

      <Section
        className="bg-secondary/60"
        eyebrow="Step library"
        title="Building blocks for almost any process"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {NODE_CATEGORIES.map((category) => (
            <div
              key={category.name}
              className="rounded-2xl border border-border bg-card p-5 shadow-soft"
            >
              <h3 className="eyebrow text-primary">{category.name}</h3>
              <ul className="mt-3 space-y-1.5 text-sm">
                {category.nodes.map((node) => (
                  <li key={node}>{node}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section eyebrow="Reliability" title="Made to keep running">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <FeatureCard icon={<GitBranch />} title="Branching">
            Send work down different paths with If/Else and Switch steps.
          </FeatureCard>
          <FeatureCard icon={<RefreshCcw />} title="AI & HTTP steps">
            Run Free and Paid Google Gemini or OpenAI ChatGPT models alongside live REST calls.
          </FeatureCard>
          <FeatureCard icon={<TimerReset />} title="Schedules & triggers">
            Start from webhooks, Telegram bots, schedules, or manual test payloads.
          </FeatureCard>
          <FeatureCard icon={<History />} title="n8n portability">
            Export any workflow cleanly as n8n-compatible JSON whenever you need.
          </FeatureCard>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
