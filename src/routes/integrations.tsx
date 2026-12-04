import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { CtaBand, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { IntegrationsStudio } from "@/components/studio/integrations-studio";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";
import { INTEGRATIONS } from "@/lib/site-content";

export const Route = createFileRoute("/integrations")({
  head: () =>
    seo(
      "Integrations — EzanaFlow",
      "Generate and test Telegram, WhatsApp Business, Gmail, Google Sheets, Chapa, AI model, and HTTP integrations.",
    ),
  component: IntegrationsPage,
});

const GROUPS = ["Messaging", "Data", "AI models", "Developer"] as const;

function IntegrationsPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Integrations"
        title="Generate and test connectors with AI"
        lead="Set up Telegram, Google Workspace, Chapa payments, AI models, and REST APIs—test live requests right in the studio."
      >
        <Button asChild size="lg">
          <Link to="/studio" search={{ tab: "integrations" }}>
            Open Integrations Studio <ArrowRight className="size-4" />
          </Link>
        </Button>
      </PageHero>

      <Section
        eyebrow="Connector Builder"
        title="Build and test live endpoints"
        lead="Describe any API or webhook to generate headers and payload templates with AI, then run a real request."
      >
        <IntegrationsStudio />
      </Section>

      <Section
        className="bg-secondary/60"
        eyebrow="Directory"
        title="Supported services & AI models"
      >
        <div className="space-y-12">
          {GROUPS.map((group) => (
            <div key={group}>
              <h2 className="eyebrow text-primary">{group}</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {INTEGRATIONS.filter((item) => item.group === group).map((item) => (
                  <li
                    key={item.name}
                    className="rounded-2xl border border-border bg-card p-5 shadow-soft"
                  >
                    <h3 className="font-semibold">{item.name}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
