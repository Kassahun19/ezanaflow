import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { CreditCard, KeyRound, Plug, Shield, UserCog } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard/settings")({
  head: () => ({
    meta: [{ title: "Settings — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: SettingsLayout,
});

const SETTINGS_TABS = [
  { to: "/dashboard/settings", label: "Profile & Workspace", icon: UserCog, exact: true },
  { to: "/dashboard/settings/api-keys", label: "API Keys & Secrets", icon: KeyRound, exact: false },
  { to: "/dashboard/settings/integrations", label: "Integrations", icon: Plug, exact: false },
  { to: "/dashboard/settings/security", label: "Security & Privacy", icon: Shield, exact: false },
  { to: "/dashboard/settings/billing", label: "Usage & Billing", icon: CreditCard, exact: false },
] as const;

function SettingsLayout() {
  return (
    <div>
      <p className="eyebrow text-primary">Settings</p>
      <h1 className="mt-2 text-3xl font-semibold">Workspace settings</h1>

      <nav
        aria-label="Settings sections"
        className="mt-6 flex flex-wrap gap-1.5 border-b border-border pb-4"
      >
        {SETTINGS_TABS.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.exact }}
            className="inline-flex items-center gap-2 rounded-lg border border-transparent px-3.5 py-2 text-sm font-medium text-muted-foreground whitespace-nowrap shrink-0 transition-colors hover:bg-muted/60 hover:text-foreground"
            activeProps={{
              className: "border-border bg-card text-foreground shadow-soft hover:bg-card",
            }}
          >
            <tab.icon className="size-4" />
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="mt-8">
        <Outlet />
      </div>
    </div>
  );
}
