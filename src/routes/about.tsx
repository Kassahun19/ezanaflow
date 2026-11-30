import { createFileRoute, Link } from "@tanstack/react-router";
import { Coins, GraduationCap, Languages } from "lucide-react";

import { CtaBand, FeatureCard, PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { Button } from "@/components/ui/button";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () =>
    seo(
      "About — EzanaFlow",
      "EzanaFlow is an Ethiopian-first platform for building AI agents and automating work, priced in Birr.",
    ),
  component: AboutPage,
});

function AboutPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="About"
        title="Automation and AI that fit how Ethiopia works"
        lead="EzanaFlow exists so that people and organizations here can build AI agents and automate work without advanced programming, and pay for it in their own currency."
      >
        <Button asChild size="lg">
          <Link to="/contact">Get in touch</Link>
        </Button>
      </PageHero>
      <Section eyebrow="What we believe" title="Built around three ideas">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<Coins />} title="Affordable and local">
            Prices are set in Ethiopian Birr, starting with a plan that costs nothing.
          </FeatureCard>
          <FeatureCard icon={<GraduationCap />} title="Open to everyone">
            Beginners, developers, startups, small businesses, schools and enterprises share one
            platform.
          </FeatureCard>
          <FeatureCard icon={<Languages />} title="Serious by standard">
            Made here, and held to the quality people expect from international software.
          </FeatureCard>
        </div>
      </Section>
      <CtaBand />
    </SiteLayout>
  );
}
