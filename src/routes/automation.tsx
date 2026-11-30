import { createFileRoute, Link } from "@tanstack/react-router";
import { GitBranch, History, RefreshCcw, TimerReset } from "lucide-react";

import { CtaBand, FeatureCard, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { WorkflowPreview } from "@/components/site/workflow-preview";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";
import { NODE_CATEGORIES } from "@/lib/site-content";

export const Route = createFileRoute("/automation")({
  head: () =>
    seo(
      "Workflow Automation — EzanaFlow",
      "Draw workflows on a canvas with triggers, AI, logic and integrations, then test and publish them.",
    ),
  component: AutomationPage,
});

function AutomationPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Workflow Automation"
        title="Draw the work once. Let it run every time."
        lead="Connect a trigger to the steps that should follow. Test with real data, then publish."
      >
        <Button asChild size="lg">
          <Link to="/register">Start automating</Link>
        </Button>
      </PageHero>
      <Section eyebrow="Try it" title="Click a step, then run the test">
        <WorkflowPreview />
      </Section>
      <Section
        className="bg-secondary/60"
        eyebrow="Step library"
        title="Building blocks for almost any process"
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {NODE_CATEGORIES.map((category) => (
            <div key={category.name} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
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
          <FeatureCard icon={<RefreshCcw />} title="Retries">
            Failed steps try again with growing pauses before giving up.
          </FeatureCard>
          <FeatureCard icon={<TimerReset />} title="Schedules">
            Run on a timetable or the moment an event arrives.
          </FeatureCard>
          <FeatureCard icon={<History />} title="Run history">
            Open any past run and see what each step received and returned.
          </FeatureCard>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
