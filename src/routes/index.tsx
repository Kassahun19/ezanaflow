import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Bot,
  BookOpenText,
  Plug,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";

import { PricingCards } from "@/components/site/pricing-cards";
import { CtaBand, FeatureCard, Section, SiteLayout } from "@/components/site/site-layout";
import { WorkflowPreview } from "@/components/site/workflow-preview";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";
import { FAQS, INTEGRATIONS, USE_CASES } from "@/lib/site-content";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () =>
    seo(
      "EzanaFlow — AI agents and workflow automation, priced in Birr",
      "Build AI agents and automate everyday work on a visual canvas. Made for Ethiopia, with plans from ETB 0 a month.",
    ),
  component: Index,
});

function Index() {
  return (
    <SiteLayout>
      <section className="relative overflow-hidden bg-navy text-navy-foreground">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(55%_60%_at_85%_0%,oklch(0.566_0.211_288/0.4),transparent_70%),radial-gradient(45%_50%_at_0%_30%,oklch(0.51_0.205_266.7/0.35),transparent_70%)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 md:pt-28">
          <p className="eyebrow text-navy-muted">Build. Automate. Deploy. Earn.</p>
          <h1 className="mt-5 max-w-4xl text-4xl leading-[1.08] font-semibold text-balance sm:text-6xl">
            AI agents and automations, <span className="text-brand-gradient">priced in Birr.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-navy-muted">
            EzanaFlow lets you draw how work should happen, add an AI agent where it helps, and let
            it run. No programming needed to start.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/studio">
                Open AI Studio <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-navy-border bg-transparent text-navy-foreground hover:bg-navy-soft hover:text-navy-foreground"
            >
              <Link to="/register">Start free</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="text-navy-muted hover:bg-navy-soft hover:text-navy-foreground"
            >
              <Link to="/pricing">See pricing</Link>
            </Button>
          </div>
          <div className="mt-14">
            <WorkflowPreview />
          </div>
        </div>
      </section>

      <Section
        eyebrow="What you can do"
        title="One place to build, run and watch your automations"
        lead="From a single Telegram bot to workflows that run across a whole organization."
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<Workflow />} title="Visual workflow studio">
            Drag steps onto a canvas or generate an entire n8n-compatible flow from plain English.
          </FeatureCard>
          <FeatureCard icon={<Bot />} title="AI agents">
            Create agents manually or with AI, connect tools and knowledge, and chat live in the
            playground.
          </FeatureCard>
          <FeatureCard icon={<BookOpenText />} title="Knowledge from your files">
            Attach business policies, FAQs, and handbooks so agents answer from your own material.
          </FeatureCard>
          <FeatureCard icon={<Plug />} title="Integrations">
            Connect Telegram, Gmail, Google Sheets, Chapa, databases and any service with a web
            address.
          </FeatureCard>
          <FeatureCard icon={<Users />} title="Team workspaces">
            Invite colleagues with roles, from viewer to owner, and keep each organization apart.
          </FeatureCard>
          <FeatureCard icon={<BarChart3 />} title="Usage you can see">
            Track runs, step latencies and model choices so costs never come as a surprise.
          </FeatureCard>
        </div>
      </Section>

      <Section className="bg-secondary/60">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow text-primary">AI agents</p>
            <h2 className="mt-3 text-3xl font-semibold text-balance sm:text-4xl">
              Agents that follow your rules, not just a prompt
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Build with Google Gemini (Free &amp; Paid) or OpenAI ChatGPT, decide which tools the
              agent may use, and test every reply before publishing.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/agents">
                Open the agent builder <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              [
                "Choice of model",
                "Free and Paid Google Gemini or OpenAI ChatGPT models for each agent.",
              ],
              ["Tools", "Let agents call your workflows, Google Workspace, and Chapa."],
              ["Memory", "Keep context across multi-turn conversations."],
              ["Guardrails", "Set explicit limits on policy, facts, and escalation."],
            ].map(([title, body]) => (
              <li key={title} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
                <ShieldCheck className="size-5 text-brand-violet" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section
        eyebrow="Integrations"
        title="Works with the tools your team already uses"
        lead="Start with the essentials and generate custom REST or webhook connectors with AI."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {INTEGRATIONS.slice(0, 8).map((item) => (
            <div
              key={item.name}
              className="rounded-xl border border-border bg-card px-4 py-3 shadow-soft"
            >
              <p className="text-sm font-semibold">{item.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{item.group}</p>
            </div>
          ))}
        </div>
        <Button asChild variant="link" className="mt-6 px-0">
          <Link to="/integrations">
            Open Integrations Studio <ArrowRight className="size-4" />
          </Link>
        </Button>
      </Section>

      <Section
        className="bg-secondary/60"
        eyebrow="Use cases"
        title="Start with a job you do every day"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {USE_CASES.map((item, i) => (
            <article
              key={item.title}
              className="rounded-2xl border border-border bg-card p-6 shadow-soft"
            >
              <p className="eyebrow text-brand-violet">0{i + 1}</p>
              <h3 className="mt-3 text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Pricing"
        title="Simple monthly plans in Ethiopian Birr"
        lead="Begin free. Each plan has clear limits on agents and workflow runs."
      >
        <PricingCards />
      </Section>

      <Section className="pt-0 md:pt-0" eyebrow="FAQ" title="Questions people ask first">
        <Accordion type="single" collapsible className="max-w-3xl">
          {FAQS.map((item) => (
            <AccordionItem key={item.q} value={item.q}>
              <AccordionTrigger className="text-left text-base">{item.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Section>

      <CtaBand />
    </SiteLayout>
  );
}
