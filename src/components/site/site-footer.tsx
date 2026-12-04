import { Link } from "@tanstack/react-router";

import { Logo } from "./logo";

const linkClass = "text-sm text-navy-muted transition-colors hover:text-navy-foreground";

export function SiteFooter() {
  return (
    <footer className="bg-navy text-navy-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo className="[&_span]:text-navy-foreground" />
          <p className="mt-4 max-w-xs text-sm text-navy-muted">
            AI agents and workflow automation built for Ethiopia, priced in Birr.
          </p>
          <p className="eyebrow mt-6 text-navy-muted">Build. Automate. Deploy. Earn.</p>
        </div>
        <nav aria-label="Product" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Product</h2>
          <Link to="/studio" className={linkClass}>
            AI Studio
          </Link>
          <Link to="/features" className={linkClass}>
            Features
          </Link>
          <Link to="/agents" className={linkClass}>
            AI Agent Builder
          </Link>
          <Link to="/automation" className={linkClass}>
            Workflow Automation
          </Link>
          <Link to="/integrations" className={linkClass}>
            Integrations
          </Link>
          <Link to="/pricing" className={linkClass}>
            Pricing
          </Link>
        </nav>
        <nav aria-label="Company" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Company</h2>
          <Link to="/about" className={linkClass}>
            About
          </Link>
          <Link to="/contact" className={linkClass}>
            Contact
          </Link>
        </nav>
        <nav aria-label="Account" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Account</h2>
          <Link to="/login" className={linkClass}>
            Sign in
          </Link>
          <Link to="/register" className={linkClass}>
            Create account
          </Link>
        </nav>
      </div>
      <div className="border-t border-navy-border">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-navy-muted sm:px-6">
          © {new Date().getFullYear()} EzanaFlow. Made in Ethiopia.
        </p>
      </div>
    </footer>
  );
}
