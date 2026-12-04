import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound, Loader2, Search, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatQualifiedModelId } from "@/lib/agent-models";
import {
  saveWorkspaceAiPreferences,
  workspaceAiPreferencesQuery,
  workspaceCredentialsQuery,
} from "@/lib/credentials-client";
import {
  AI_PROVIDER_DEFINITIONS,
  INTEGRATION_PROVIDER_DEFINITIONS,
  type AiProviderSlug,
  type CredentialCategory,
} from "@/lib/credentials-registry";

import { CredentialCard } from "./credential-card";

export function CredentialsManager({
  organizationId,
  sectionFilter = "all",
}: {
  organizationId: string;
  sectionFilter?: "all" | CredentialCategory;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "connected">("all");
  const [savingPrefs, setSavingPrefs] = useState(false);

  const credsQuery = useQuery(workspaceCredentialsQuery(organizationId));
  const prefsQuery = useQuery(workspaceAiPreferencesQuery(organizationId));

  const [prefProvider, setPrefProvider] = useState<AiProviderSlug>("gemini");
  const [prefModel, setPrefModel] = useState<string>("google/gemini-4-hydrogen");

  useEffect(() => {
    if (prefsQuery.data?.preferences) {
      setPrefProvider(prefsQuery.data.preferences.defaultProvider);
      setPrefModel(prefsQuery.data.preferences.defaultModel);
    }
  }, [prefsQuery.data]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("oauth_connected");
    const err = params.get("oauth_error");
    if (connected) {
      toast.success(`${connected} connected via Google OAuth.`);
      params.delete("oauth_connected");
      const next = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (next ? `?${next}` : ""));
      queryClient.invalidateQueries({ queryKey: ["workspace-credentials"] });
    } else if (err) {
      toast.error(`Google OAuth error: ${err}`);
      params.delete("oauth_error");
      const next = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (next ? `?${next}` : ""));
    }
  }, [queryClient]);

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["workspace-credentials"] }),
      queryClient.invalidateQueries({ queryKey: ["workspace-ai-preferences"] }),
    ]);
  }

  async function handleSaveDefaultAi(provider: AiProviderSlug, model: string) {
    setSavingPrefs(true);
    try {
      await saveWorkspaceAiPreferences({
        organizationId,
        defaultProvider: provider,
        defaultModel: model,
      });
      await refreshAll();
      toast.success("Workspace default AI provider updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save AI preferences.");
    } finally {
      setSavingPrefs(false);
    }
  }

  const credentials = credsQuery.data?.credentials ?? [];
  const envFallbacks = credsQuery.data?.envFallbackProviders;
  const canManage = credsQuery.data?.canManage ?? false;

  const q = search.trim().toLowerCase();
  const matchesFilters = (name: string, desc: string, slug: string) => {
    if (
      q &&
      !name.toLowerCase().includes(q) &&
      !desc.toLowerCase().includes(q) &&
      !slug.includes(q)
    ) {
      return false;
    }
    if (statusFilter === "connected") {
      const cred = credentials.find((c) => c.provider === slug);
      return cred?.connectionStatus === "connected";
    }
    return true;
  };

  const aiDefs = AI_PROVIDER_DEFINITIONS.filter((d) =>
    matchesFilters(d.name, d.description, d.slug),
  );
  const intDefs = INTEGRATION_PROVIDER_DEFINITIONS.filter((d) =>
    matchesFilters(d.name, d.description, d.slug),
  );

  const selectedProviderDef =
    AI_PROVIDER_DEFINITIONS.find((d) => d.slug === prefProvider) ?? AI_PROVIDER_DEFINITIONS[0]!;
  const selectedProviderCred = credentials.find((c) => c.provider === prefProvider);
  const prefModelChoices = Array.from(
    new Set([
      ...(selectedProviderDef.curatedModels?.map((m) =>
        formatQualifiedModelId(prefProvider, m.id),
      ) ?? []),
      ...(selectedProviderCred?.metadata.availableModels?.map((m) =>
        formatQualifiedModelId(prefProvider, m),
      ) ?? []),
    ]),
  );

  if (credsQuery.isLoading) {
    return (
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const connectedAiCount = credentials.filter(
    (c) => c.category === "ai_provider" && c.connectionStatus === "connected",
  ).length;
  const connectedIntCount = credentials.filter(
    (c) => c.category === "integration" && c.connectionStatus === "connected",
  ).length;

  return (
    <div className="space-y-8">
      {!canManage ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground"
        >
          <ShieldCheck className="size-4 shrink-0 text-primary" />
          You have read-only access to workspace credential metadata. Workspace owners, admins, and
          developers can add, test, or remove secrets.
        </div>
      ) : null}

      {sectionFilter !== "integration" ? (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="inline-flex items-center gap-2 text-base font-semibold">
                <Sparkles className="size-4 text-primary" /> Default AI Provider &amp; Model
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Used automatically by AI Agent Builder and AI Workflow Auto-Builder across this
                workspace.
              </p>
            </div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {connectedAiCount} AI {connectedAiCount === 1 ? "provider" : "providers"} connected ·{" "}
              {connectedIntCount} {connectedIntCount === 1 ? "integration" : "integrations"}{" "}
              connected
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="grid gap-1.5">
              <Label htmlFor="default-ai-provider" className="text-xs">
                Default AI Provider
              </Label>
              <Select
                disabled={!canManage}
                value={prefProvider}
                onValueChange={(v) => {
                  const slug = v as AiProviderSlug;
                  setPrefProvider(slug);
                  const def = AI_PROVIDER_DEFINITIONS.find((d) => d.slug === slug);
                  if (def?.defaultModel) {
                    setPrefModel(formatQualifiedModelId(slug, def.defaultModel));
                  }
                }}
              >
                <SelectTrigger id="default-ai-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AI_PROVIDER_DEFINITIONS.map((def) => {
                    const cred = credentials.find((c) => c.provider === def.slug);
                    const connected = cred?.connectionStatus === "connected";
                    return (
                      <SelectItem key={def.slug} value={def.slug}>
                        {def.name}
                        {connected ? " · Connected" : " · Not connected"}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="default-ai-model" className="text-xs">
                Default Model
              </Label>
              <Select disabled={!canManage} value={prefModel} onValueChange={setPrefModel}>
                <SelectTrigger id="default-ai-model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {prefModelChoices.map((id) => (
                    <SelectItem key={id} value={id}>
                      {id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              disabled={!canManage || savingPrefs}
              onClick={() => handleSaveDefaultAi(prefProvider, prefModel)}
              className="whitespace-nowrap shrink-0"
            >
              {savingPrefs ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Save Default
            </Button>
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter providers or integrations…"
            className="pl-9"
            aria-label="Filter providers or integrations"
          />
        </div>
        <div className="inline-flex rounded-lg border border-border bg-muted p-1">
          {(
            [
              ["all", "All"],
              ["connected", "Connected Only"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === id
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sectionFilter !== "integration" ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold">AI Providers</h2>
              <p className="text-xs text-muted-foreground">
                Encrypted with AES-256-GCM. Keys never leave the backend or appear in client
                storage.
              </p>
            </div>
          </div>

          {aiDefs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No AI providers match your filter.
            </p>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {aiDefs.map((def) => {
                const cred = credentials.find((c) => c.provider === def.slug);
                return (
                  <CredentialCard
                    key={def.slug}
                    definition={def}
                    credential={cred}
                    envFallbackActive={Boolean(envFallbacks?.[def.slug as AiProviderSlug])}
                    canManage={canManage}
                    organizationId={organizationId}
                    isDefaultAiProvider={prefProvider === def.slug}
                    onChanged={refreshAll}
                    onSetDefaultAi={async (provider, qualifiedModel) => {
                      setPrefProvider(provider);
                      setPrefModel(qualifiedModel);
                      await handleSaveDefaultAi(provider, qualifiedModel);
                    }}
                  />
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {sectionFilter !== "ai_provider" ? (
        <section className="space-y-4">
          <div>
            <h2 className="inline-flex items-center gap-2 text-xl font-semibold">
              <KeyRound className="size-4 text-primary" /> Integration Credentials
            </h2>
            <p className="text-xs text-muted-foreground">
              Third-party bots, Google OAuth 2.0 apps, SMTP mail relays, and signed webhook
              endpoints.
            </p>
          </div>

          {intDefs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No integrations match your filter.
            </p>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {intDefs.map((def) => {
                const cred = credentials.find((c) => c.provider === def.slug);
                return (
                  <CredentialCard
                    key={def.slug}
                    definition={def}
                    credential={cred}
                    canManage={canManage}
                    organizationId={organizationId}
                    onChanged={refreshAll}
                  />
                );
              })}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
