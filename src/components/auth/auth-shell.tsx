import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Logo } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";

export function AuthShell({
  title,
  lead,
  children,
  footer,
}: {
  title: string;
  lead: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-navy p-12 text-navy-foreground lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_10%,oklch(0.566_0.211_288/0.4),transparent_70%)]"
        />
        <Link to="/" className="relative" aria-label="EzanaFlow home">
          <Logo className="[&_span]:text-navy-foreground" />
        </Link>
        <div className="relative">
          <p className="eyebrow text-navy-muted">Build. Automate. Deploy. Earn.</p>
          <p className="mt-4 max-w-md font-display text-3xl leading-tight font-semibold">
            Draw how the work should happen. Let EzanaFlow run it.
          </p>
        </div>
      </aside>
      <main className="flex flex-col bg-background">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link to="/" className="lg:invisible" aria-label="EzanaFlow home">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-16 sm:px-6">
          <div className="w-full max-w-sm">
            <h1 className="text-3xl font-semibold">{title}</h1>
            <p className="mt-2 text-muted-foreground">{lead}</p>
            <div className="mt-8">{children}</div>
            {footer ? <p className="mt-6 text-sm text-muted-foreground">{footer}</p> : null}
          </div>
        </div>
      </main>
    </div>
  );
}
