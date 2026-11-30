import { createFileRoute, Link } from "@tanstack/react-router";

import { CtaBand, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";
import { INTEGRATIONS } from "@/lib/site-content";

export const Route = createFileRoute("/integrations")({
  head: () =>
    seo(
      "Integrations — EzanaFlow",
      "Connect Telegram, WhatsApp Business, Gmail, Google Sheets, databases, AI models and any HTTP service.",
    ),
  component: IntegrationsPage,
});

const GROUPS = ["Messaging", "Data", "AI models", "Developer"] as const;

function IntegrationsPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Integrations"
        title="Connect the services your work depends on"
        lead="Each connection is set up once, tested, and then reused across your workflows and agents."
      >
        <Button asChild size="lg">
          <Link to="/register">Start free</Link>
        </Button>
      </PageHero>
      <Section>
        <div className="space-y-12">
          {GROUPS.map((group) => (
            <div key={group}>
              <h2 className="eyebrow text-primary">{group}</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {INTEGRATIONS.filter((item) => item.group === group).map((item) => (
                  <li key={item.name} className="rounded-2xl border border-border bg-card p-5 shadow-soft">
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
