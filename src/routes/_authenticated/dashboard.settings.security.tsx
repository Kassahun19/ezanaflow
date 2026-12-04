import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, KeyRound, Lock, ShieldCheck, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { workspaceCredentialsQuery } from "@/lib/credentials-client";
import { ROLE_LABELS, workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/settings/security")({
  head: () => ({
    meta: [{ title: "Security & Privacy — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: SecuritySettingsPage,
});

function SecuritySettingsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  const credsQuery = useQuery(workspaceCredentialsQuery(data.organization.id));
  const storedCount = credsQuery.data?.credentials.length ?? 0;
  const connectedCount =
    credsQuery.data?.credentials.filter((c) => c.connectionStatus === "connected").length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Security &amp; Privacy</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Workspace encryption controls, credential isolation, and role-based access policy for{" "}
            {data.organization.name}.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/dashboard/settings/api-keys">
            Manage API Keys <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4 text-primary" /> At-Rest Encryption
          </div>
          <p className="mt-3 font-display text-xl font-semibold">AES-256-GCM</p>
          <p className="mt-1 text-xs text-muted-foreground">
            All API keys, OAuth secrets, and SMTP passwords are encrypted server-side before storage
            with authenticated GCM tags.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <KeyRound className="size-4 text-primary" /> Stored Credentials
          </div>
          <p className="mt-3 font-display text-xl font-semibold tabular-nums">
            {storedCount} saved · {connectedCount} verified
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Decrypted secrets never leave the server and are never returned to browser storage or
            API responses.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="size-4 text-primary" /> Your Access Role
          </div>
          <p className="mt-3 font-display text-xl font-semibold">{ROLE_LABELS[data.role]}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {credsQuery.data?.canManage
              ? "Authorized to save, rotate, test, and remove workspace credentials."
              : "Read-only metadata access. Contact a workspace owner or admin to rotate keys."}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="size-4 text-success" /> Enforced Vault Safeguards
        </h3>
        <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
          <li>
            <span className="font-medium text-foreground">Zero browser secret storage:</span>{" "}
            Credentials are never written to localStorage, sessionStorage, cookies, or exported
            workflow JSON files.
          </li>
          <li>
            <span className="font-medium text-foreground">Masked API responses:</span> UI forms
            display masked prefixes and suffixes only (e.g.{" "}
            <code className="font-mono text-xs">AIzaSy••••••••••••1234</code>).
          </li>
          <li>
            <span className="font-medium text-foreground">Workspace tenant isolation:</span> Every
            credential request verifies a valid Bearer session and organization membership before
            decryption.
          </li>
          <li>
            <span className="font-medium text-foreground">Secret log scrubbing:</span> Provider
            errors and connection diagnostics redact API keys, bot tokens, and OAuth client secrets
            automatically.
          </li>
        </ul>
      </section>
    </div>
  );
}
