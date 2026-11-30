import { createFileRoute, Link } from "@tanstack/react-router";
import { Brain, Gauge, ListChecks, MessagesSquare, ShieldCheck, Wrench } from "lucide-react";

import { CtaBand, FeatureCard, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/agents")({
  head: () =>
    seo(
      "AI Agent Builder — EzanaFlow",
      "Design AI agents with instructions, tools, memory and guardrails, and test them before they go live.",
    ),
  component: AgentsPage,
});

const STEPS = [
  ["Describe the job", "Name the agent and write its instructions in plain language."],
  ["Pick a model", "Choose Gemini, OpenAI or Claude and set limits that fit your budget."],
  ["Add tools and knowledge", "Connect workflows, services and documents the agent may use."],
  ["Test, then publish", "Try real questions in the playground before anyone else sees it."],
] as const;

function AgentsPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="AI Agent Builder"
        title="Give your team an assistant that knows your work"
        lead="Build agents that answer, decide and act using your own documents and tools, within limits you set."
      >
        <Button asChild size="lg">
          <Link to="/register">Build your first agent</Link>
        </Button>
      </PageHero>
      <Section eyebrow="How it works" title="From idea to working agent in four steps">
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <p className="eyebrow text-brand-violet">Step {i + 1}</p>
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section className="bg-secondary/60" eyebrow="Capabilities" title="What an agent can do">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<Wrench />} title="Use tools">
            Call workflows and connected services to look things up or take action.
          </FeatureCard>
          <FeatureCard icon={<Brain />} title="Remember context">
            Keep track of the conversation so people do not repeat themselves.
          </FeatureCard>
          <FeatureCard icon={<MessagesSquare />} title="Playground and history">
            Chat with the agent while you build and review past conversations.
          </FeatureCard>
          <FeatureCard icon={<ListChecks />} title="Structured answers">
            Ask for answers in a fixed shape so the next step can rely on them.
          </FeatureCard>
          <FeatureCard icon={<ShieldCheck />} title="Guardrails">
            Limit steps, tokens and topics so the agent stays on task.
          </FeatureCard>
          <FeatureCard icon={<Gauge />} title="Cost tracking">
            Every AI request records the model and tokens used against your credits.
          </FeatureCard>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
