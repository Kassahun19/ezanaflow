import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-navy text-navy-foreground">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(60%_80%_at_80%_0%,oklch(0.566_0.211_288/0.35),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
        <p className="eyebrow text-navy-muted">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold text-balance sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-lg text-navy-muted">{lead}</p>
        {children ? <div className="mt-8 flex flex-wrap gap-3">{children}</div> : null}
      </div>
    </section>
  );
}

export function Section({
  eyebrow,
  title,
  lead,
  children,
  className,
}: {
  eyebrow?: string;
  title?: string;
  lead?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("py-16 md:py-24", className)}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {title ? (
          <div className="mb-10 max-w-2xl md:mb-14">
            {eyebrow ? <p className="eyebrow text-primary">{eyebrow}</p> : null}
            <h2 className="mt-3 text-3xl font-semibold text-balance sm:text-4xl">{title}</h2>
            {lead ? <p className="mt-4 text-lg text-muted-foreground">{lead}</p> : null}
          </div>
        ) : null}
        {children}
      </div>
    </section>
  );
}

export function FeatureCard({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-soft transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary [&_svg]:size-5">
        {icon}
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

export function CtaBand() {
  return (
    <section className="px-4 pb-20 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-brand-gradient px-6 py-14 text-center text-primary-foreground shadow-elevated sm:px-12">
        <h2 className="mx-auto max-w-2xl text-3xl font-semibold text-balance sm:text-4xl">
          Start with one agent and 100 runs, free.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-primary-foreground/85">
          Create your workspace in a minute. Move to a paid plan in Birr when your work grows.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" variant="secondary">
            <Link to="/register">
              Create free account <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <Link to="/pricing">See pricing</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
