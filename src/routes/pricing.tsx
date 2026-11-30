import { createFileRoute } from "@tanstack/react-router";

import { PricingCards } from "@/components/site/pricing-cards";
import { CtaBand, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/pricing")({
  head: () =>
    seo(
      "Pricing in Ethiopian Birr — EzanaFlow",
      "EzanaFlow plans in ETB: Free, Starter, Pro, Business and Enterprise, each with clear agent and run limits.",
    ),
  component: PricingPage,
});

function PricingPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Pricing"
        title="Plans priced in Ethiopian Birr"
        lead="Pay monthly in ETB. Every plan states how many agents you can run and how many workflow executions are included."
      />
      <Section>
        <PricingCards />
        <p className="mt-8 max-w-2xl text-sm text-muted-foreground">
          Local payment options are being set up. Until they are ready, every new workspace starts
          on the Free plan. AI usage on every plan is measured in credits so costs stay within a
          budget.
        </p>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
