import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Brain,
  Gauge,
  ListChecks,
  MessagesSquare,
  ShieldCheck,
  Wrench,
} from "lucide-react";

import { CtaBand, FeatureCard, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { AgentBuilder } from "@/components/studio/agent-builder";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/agents")({
  head: () =>
    seo(
      "AI Agent Builder — EzanaFlow",
      "Build AI agents manually or automatically with Free and Paid Google Gemini and OpenAI ChatGPT models.",
    ),
  component: AgentsPage,
});

const STEPS = [
  [
    "Describe or draft manually",
    "Write a one-sentence business brief for AI to generate your agent, or configure every field yourself.",
  ],
  [
    "Pick Free Gemini or OpenAI models",
    "Start with Free Gemini API Key models (Hydrogen, Flash Lite) with no upgrade required, or switch to OpenAI ChatGPT (GPT-4o mini, GPT-4.1).",
  ],
  [
    "Attach tools & knowledge",
    "Enable Telegram, Gmail, Google Sheets, Chapa, and your own business policies.",
  ],
  [
    "Test live & export",
    "Chat with your agent in the real-time playground and export portable JSON.",
  ],
] as const;

function AgentsPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="AI Agent Builder"
        title="Build real AI agents manually or with AI"
        lead="Create customer support, Office Intelligence, and sales agents powered by Free and Paid AI models—and test them live below."
      >
        <Button asChild size="lg">
          <Link to="/studio" search={{ tab: "agents" }}>
            Open full AI Studio <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="border-navy-border bg-transparent text-navy-foreground hover:bg-navy-soft hover:text-navy-foreground"
        >
          <Link to="/register">Save to workspace</Link>
        </Button>
      </PageHero>

      <Section
        eyebrow="Interactive Builder"
        title="Create, configure, and chat with your agent right now"
        lead="Use Build with AI to generate instructions, tools, and knowledge automatically, or switch to Manual Builder."
      >
        <AgentBuilder />
      </Section>

      <Section
        className="bg-secondary/60"
        eyebrow="How it works"
        title="From idea to working agent in four steps"
      >
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <p className="eyebrow text-brand-violet">0{i + 1}</p>
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section eyebrow="Capabilities" title="What an agent can do">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<Wrench />} title="Use tools">
            Connect Telegram, WhatsApp, Gmail, Google Sheets, databases, and Chapa payment checks.
          </FeatureCard>
          <FeatureCard icon={<Brain />} title="Remember context">
            Keep track of the conversation so customers and teammates do not repeat themselves.
          </FeatureCard>
          <FeatureCard icon={<MessagesSquare />} title="Live playground">
            Test real multi-turn conversations against your instructions and knowledge base.
          </FeatureCard>
          <FeatureCard icon={<ListChecks />} title="Structured answers">
            Return clean JSON outputs that downstream workflow steps can route and act on.
          </FeatureCard>
          <FeatureCard icon={<ShieldCheck />} title="Guardrails">
            Set explicit rules and escalation boundaries so every assistant stays on policy.
          </FeatureCard>
          <FeatureCard icon={<Gauge />} title="Free & Paid models">
            Switch between Free Gemini models and Paid Gemini or OpenAI ChatGPT models at any time.
          </FeatureCard>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
