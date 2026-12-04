import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  Outlet,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Bot, LayoutDashboard, LogOut, Plug, Settings, Workflow } from "lucide-react";

import { CreditsPrompt } from "@/components/dashboard/credits-prompt";
import { Logo } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { PLANS } from "@/lib/plans";
import { ROLE_LABELS, workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceQuery),
  component: DashboardLayout,
  errorComponent: DashboardError,
  notFoundComponent: () => (
    <div className="p-10 text-center">
      <p className="text-muted-foreground">That page doesn't exist.</p>
      <Button asChild className="mt-4">
        <Link to="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  ),
});

const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/dashboard/agents", label: "AI Agents", icon: Bot, exact: false },
  { to: "/dashboard/workflows", label: "Workflows", icon: Workflow, exact: false },
  { to: "/dashboard/integrations", label: "Integrations", icon: Plug, exact: false },
  { to: "/dashboard/settings", label: "Settings", icon: Settings, exact: false },
] as const;

function DashboardError({ error, reset }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : "Please try again.";
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
      <div className="max-w-sm">
        <h1 className="text-xl font-semibold">We couldn't load your workspace</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <Button
          className="mt-6"
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Try again
        </Button>
      </div>
    </div>
  );
}

function DashboardLayout() {
  const { data } = useSuspenseQuery(workspaceQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const plan = PLANS.find((p) => p.id === data.organization.plan) ?? PLANS[0]!;

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-4">
          <Link to="/" aria-label="EzanaFlow home">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <div className="mx-4 rounded-xl border border-sidebar-border bg-background px-3 py-2.5">
          <p className="eyebrow text-[0.625rem] text-muted-foreground">Workspace</p>
          <p className="truncate text-sm font-semibold">{data.organization.name}</p>
          <p className="text-xs text-muted-foreground">{ROLE_LABELS[data.role]}</p>
        </div>
        <nav
          aria-label="Dashboard"
          className="flex gap-1 overflow-x-auto p-4 lg:flex-1 lg:flex-col"
        >
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
              activeProps={{ className: "bg-sidebar-accent text-sidebar-foreground" }}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-sidebar-border p-4 lg:block">
          <p className="truncate text-sm font-medium">{data.fullName || data.email}</p>
          <p className="truncate text-xs text-muted-foreground">{data.email}</p>
          <Button variant="outline" size="sm" className="mt-3 w-full" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </aside>
      <main className="min-w-0">
        <div className="flex justify-end px-4 pt-4 lg:hidden">
          <Button variant="outline" size="sm" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 lg:py-12">
          <CreditsPrompt planId={plan.id} planName={plan.name} />
          <Outlet />
        </div>
      </main>
    </div>
  );
}
