import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpenText,
  Bot,
  History,
  KeyRound,
  Plug,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";

import { CtaBand, FeatureCard, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/features")({
  head: () =>
    seo(
      "Features — EzanaFlow",
      "Visual workflows, AI agents, knowledge bases, integrations, team roles and usage tracking in one platform.",
    ),
  component: FeaturesPage,
});

function FeaturesPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Features"
        title="Everything you need to automate work with AI"
        lead="EzanaFlow brings building, running and monitoring together, so beginners and developers can work in the same place."
      >
        <Button asChild size="lg">
          <Link to="/register">Start free</Link>
        </Button>
      </PageHero>
      <Section eyebrow="Build" title="Create without writing code">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<Workflow />} title="Visual workflow studio">
            A canvas with a searchable step library, settings for each step, undo and redo.
          </FeatureCard>
          <FeatureCard icon={<Bot />} title="AI agent builder">
            Instructions, model choice, tools, memory and guardrails, with a playground for
            testing.
          </FeatureCard>
          <FeatureCard icon={<BookOpenText />} title="Knowledge bases">
            Upload PDF, Word, Excel, CSV and text files so agents can search them for answers.
          </FeatureCard>
        </div>
      </Section>
      <Section className="bg-secondary/60" eyebrow="Run" title="Run with confidence">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<History />} title="Versions and history">
            Published workflows are fixed versions. Every run keeps a record of each step.
          </FeatureCard>
          <FeatureCard icon={<Plug />} title="Integrations">
            Connect messaging apps, spreadsheets, databases and any HTTP service.
          </FeatureCard>
          <FeatureCard icon={<BarChart3 />} title="Usage and credits">
            See runs, failures and AI credit use against your plan limits.
          </FeatureCard>
        </div>
      </Section>
      <Section eyebrow="Manage" title="Built for teams and organizations">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<Users />} title="Workspaces and roles">
            Owner, admin, developer, editor, viewer and billing manager roles for each
            organization.
          </FeatureCard>
          <FeatureCard icon={<ShieldCheck />} title="Separate by design">
            Members only see the workflows, agents and documents of their own organization.
          </FeatureCard>
          <FeatureCard icon={<KeyRound />} title="Protected connections">
            Passwords and keys for connected services are stored encrypted and never shown in
            logs.
          </FeatureCard>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
