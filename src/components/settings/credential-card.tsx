import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  MessageCircle,
  Plug,
  Send,
  ShieldAlert,
  Sparkles,
  Table2,
  Trash2,
  Unplug,
  Webhook,
  Zap,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import { Textarea } from "@/components/ui/textarea";
import { formatQualifiedModelId } from "@/lib/agent-models";
import {
  deleteWorkspaceCredential,
  disconnectGoogleOAuth,
  saveWorkspaceCredential,
  startGoogleOAuth,
  testWorkspaceCredential,
  updateWorkspaceCredential,
} from "@/lib/credentials-client";
import type {
  AiProviderSlug,
  ConnectionStatus,
  ProviderDefinition,
  SafeCredentialRecord,
} from "@/lib/credentials-registry";
import { cn } from "@/lib/utils";

function providerIcon(slug: ProviderDefinition["slug"]): ReactNode {
  switch (slug) {
    case "gemini":
      return <Sparkles className="size-4 text-primary" />;
    case "openai":
      return <Bot className="size-4 text-primary" />;
    case "anthropic":
      return <Cpu className="size-4 text-brand-violet" />;
    case "groq":
      return <Zap className="size-4 text-warning" />;
    case "openrouter":
      return <KeyRound className="size-4 text-primary" />;
    case "telegram":
      return <Send className="size-4 text-primary" />;
    case "google_sheets":
      return <Table2 className="size-4 text-success" />;
    case "google_services":
      return <Plug className="size-4 text-primary" />;
    case "smtp":
      return <Mail className="size-4 text-primary" />;
    case "webhooks":
      return <Webhook className="size-4 text-brand-violet" />;
    case "slack":
    case "discord":
    case "whatsapp":
      return <MessageCircle className="size-4 text-primary" />;
    default:
      return <KeyRound className="size-4 text-primary" />;
  }
}

function StatusIndicator({ status }: { status: ConnectionStatus }) {
  switch (status) {
    case "connected":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success whitespace-nowrap shrink-0">
          <CheckCircle2 className="size-3.5" /> Connected
        </span>
      );
    case "testing":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary whitespace-nowrap shrink-0">
          <Loader2 className="size-3.5 animate-spin" /> Testing Connection
        </span>
      );
    case "connection_failed":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive whitespace-nowrap shrink-0">
          <AlertCircle className="size-3.5" /> Connection Failed
        </span>
      );
    case "expired":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warning whitespace-nowrap shrink-0">
          <ShieldAlert className="size-3.5" /> Expired
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground whitespace-nowrap shrink-0">
          <span className="size-2 rounded-full bg-muted-foreground/50" /> Not Configured
        </span>
      );
  }
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return "Never tested";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Never tested";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CredentialCard({
  definition,
  credential,
  envFallbackActive = false,
  canManage,
  organizationId,
  isDefaultAiProvider = false,
  onChanged,
  onSetDefaultAi,
}: {
  definition: ProviderDefinition;
  credential?: SafeCredentialRecord;
  envFallbackActive?: boolean;
  canManage: boolean;
  organizationId: string;
  isDefaultAiProvider?: boolean;
  onChanged: () => Promise<void> | void;
  onSetDefaultAi?: (provider: AiProviderSlug, qualifiedModelId: string) => Promise<void> | void;
}) {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});
  const [selectedModel, setSelectedModel] = useState<string>(definition.defaultModel ?? "");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const f of definition.fields) {
      if (f.secret) {
        initial[f.key] = "";
      } else {
        const savedVal = credential?.metadata.nonSecretFields?.[f.key];
        if (savedVal !== undefined) {
          initial[f.key] = savedVal;
        } else if (
          f.key === "redirectUri" &&
          typeof window !== "undefined" &&
          definition.slug === "google_sheets"
        ) {
          initial[f.key] = `${window.location.origin}/api/settings/oauth/google/callback`;
        } else {
          initial[f.key] = f.defaultValue ?? "";
        }
      }
    }
    setFields(initial);
    setSelectedModel(credential?.metadata.defaultModel ?? definition.defaultModel ?? "");
  }, [definition, credential]);

  const effectiveStatus: ConnectionStatus = testing
    ? "testing"
    : (credential?.connectionStatus ?? "not_configured");

  const availableModels = Array.from(
    new Set([
      ...(definition.curatedModels?.map((m) => m.id) ?? []),
      ...(credential?.metadata.availableModels ?? []),
    ]),
  );

  const hasSavedSecrets =
    Boolean(credential) && Object.keys(credential?.metadata.maskedFields ?? {}).length > 0;

  const hasUnsavedInput = definition.fields.some((f) => {
    const val = (fields[f.key] ?? "").trim();
    if (f.secret) return val.length > 0;
    const saved = credential?.metadata.nonSecretFields?.[f.key] ?? "";
    return credential ? val !== saved : val.length > 0 && val !== (f.defaultValue ?? "");
  });

  async function saveOrUpdate(): Promise<SafeCredentialRecord | null> {
    if (!canManage) return null;
    setSaving(true);
    try {
      const payloadFields: Record<string, string> = {};
      for (const f of definition.fields) {
        const val = (fields[f.key] ?? "").trim();
        if (f.secret) {
          if (val) payloadFields[f.key] = val;
        } else {
          payloadFields[f.key] = val;
        }
      }

      if (credential) {
        const res = await updateWorkspaceCredential(credential.id, {
          organizationId,
          defaultModel: selectedModel || undefined,
          fields: payloadFields,
        });
        toast.success(`${definition.name} credentials updated. Run Test Connection to verify.`);
        await onChanged();
        return res.credential;
      }

      const res = await saveWorkspaceCredential({
        organizationId,
        provider: definition.slug,
        defaultModel: selectedModel || undefined,
        fields: payloadFields,
      });
      toast.success(`${definition.name} configuration saved. Click Test Connection to verify.`);
      await onChanged();
      return res.credential;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not save ${definition.name}.`);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    if (!canManage || testing) return;
    setTesting(true);
    try {
      let targetCred = credential;
      if (!targetCred || hasUnsavedInput) {
        const saved = await saveOrUpdate();
        if (!saved) return;
        targetCred = saved;
      }
      const res = await testWorkspaceCredential(targetCred.id, organizationId);
      await onChanged();
      if (res.testResult.ok) {
        toast.success(res.testResult.summary);
      } else {
        toast.error(res.testResult.summary);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Connection test failed.");
    } finally {
      setTesting(false);
    }
  }

  async function handleDelete() {
    if (!credential || !canManage || deleting) return;
    setDeleting(true);
    try {
      await deleteWorkspaceCredential(credential.id, organizationId);
      toast.success(`${definition.name} credentials removed.`);
      await onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete credentials.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleGoogleOAuthConnect() {
    if (!canManage || oauthBusy) return;
    if (definition.slug !== "google_sheets" && definition.slug !== "google_services") return;
    setOauthBusy(true);
    try {
      if (!credential || hasUnsavedInput) {
        const saved = await saveOrUpdate();
        if (!saved) return;
      }
      const res = await startGoogleOAuth({
        organizationId,
        provider: definition.slug,
        returnTo: window.location.pathname,
      });
      window.location.assign(res.authUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start Google OAuth.");
      setOauthBusy(false);
    }
  }

  async function handleGoogleOAuthDisconnect() {
    if (!canManage || oauthBusy) return;
    if (definition.slug !== "google_sheets" && definition.slug !== "google_services") return;
    setOauthBusy(true);
    try {
      await disconnectGoogleOAuth({ organizationId, provider: definition.slug });
      toast.success(`Disconnected ${definition.name} OAuth account.`);
      await onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not disconnect OAuth.");
    } finally {
      setOauthBusy(false);
    }
  }

  return (
    <article
      id={definition.slug}
      className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-soft"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent">
              {providerIcon(definition.slug)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold">{definition.name}</h3>
                {isDefaultAiProvider ? (
                  <span className="text-xs font-medium text-primary">· Default Provider</span>
                ) : null}
                {definition.planned ? (
                  <span className="text-xs text-muted-foreground">· Connector Vault</span>
                ) : null}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {definition.description}
              </p>
            </div>
          </div>
          <StatusIndicator status={effectiveStatus} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="size-3.5" />
            Last tested: {formatTimestamp(credential?.lastTestedAt ?? null)}
          </span>
          {credential?.metadata.rateLimitInfo?.remaining ? (
            <span className="font-mono tabular-nums">
              Rate remaining: {credential.metadata.rateLimitInfo.remaining}
            </span>
          ) : null}
          {credential?.metadata.rateLimitInfo?.creditsRemaining ? (
            <span className="font-mono tabular-nums">
              Credits: {credential.metadata.rateLimitInfo.creditsRemaining}
            </span>
          ) : null}
          {!credential && envFallbackActive ? (
            <span className="text-primary">Server fallback key active</span>
          ) : null}
        </div>

        {credential?.metadata.lastTestedSummary ? (
          <p
            className={cn(
              "mt-2.5 text-xs",
              effectiveStatus === "connection_failed" || effectiveStatus === "expired"
                ? "text-destructive"
                : "text-muted-foreground",
            )}
          >
            {credential.metadata.lastTestedSummary}
          </p>
        ) : null}

        <div className="mt-4 grid gap-3">
          {definition.fields.map((field) => {
            const inputId = `${definition.slug}-${field.key}`;
            const maskedSaved = credential?.metadata.maskedFields?.[field.key];
            const isRevealed = Boolean(revealMap[field.key]);

            if (field.type === "select") {
              return (
                <div key={field.key} className="grid gap-1.5">
                  <Label htmlFor={inputId} className="text-xs">
                    {field.label}
                  </Label>
                  <Select
                    disabled={!canManage}
                    value={fields[field.key] || field.defaultValue || ""}
                    onValueChange={(v) => setFields((prev) => ({ ...prev, [field.key]: v }))}
                  >
                    <SelectTrigger id={inputId}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(field.options ?? []).map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            }

            if (field.type === "textarea") {
              return (
                <div key={field.key} className="grid gap-1.5">
                  <Label htmlFor={inputId} className="text-xs">
                    {field.label}
                  </Label>
                  <Textarea
                    id={inputId}
                    rows={3}
                    disabled={!canManage}
                    className="font-mono text-xs"
                    placeholder={field.placeholder}
                    value={fields[field.key] ?? ""}
                    onChange={(e) =>
                      setFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                  />
                </div>
              );
            }

            return (
              <div key={field.key} className="grid gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={inputId} className="text-xs">
                    {field.label}
                    {field.required ? "" : " "}
                  </Label>
                  {field.secret && maskedSaved ? (
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      Saved: {maskedSaved}
                    </span>
                  ) : null}
                </div>
                <div className="relative">
                  <Input
                    id={inputId}
                    type={
                      field.secret && !isRevealed
                        ? "password"
                        : field.type === "number"
                          ? "number"
                          : "text"
                    }
                    autoComplete="off"
                    spellCheck={false}
                    disabled={!canManage}
                    className={cn(field.secret ? "pr-9 font-mono text-xs" : "text-sm")}
                    placeholder={
                      field.secret && maskedSaved
                        ? `Stored (${maskedSaved}) — enter new value to rotate`
                        : field.placeholder
                    }
                    value={fields[field.key] ?? ""}
                    onChange={(e) =>
                      setFields((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                  />
                  {field.secret ? (
                    <button
                      type="button"
                      aria-label={isRevealed ? `Hide ${field.label}` : `Show ${field.label}`}
                      onClick={() =>
                        setRevealMap((prev) => ({ ...prev, [field.key]: !prev[field.key] }))
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {isRevealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}

          {definition.category === "ai_provider" ? (
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`${definition.slug}-model`} className="text-xs">
                  Default Model
                </Label>
                {credential?.metadata.availableModels?.length ? (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {credential.metadata.availableModels.length} models verified
                  </span>
                ) : null}
              </div>
              <Select
                disabled={!canManage}
                value={selectedModel || definition.defaultModel || ""}
                onValueChange={setSelectedModel}
              >
                <SelectTrigger id={`${definition.slug}-model`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableModels.map((modelId) => {
                    const curated = definition.curatedModels?.find((m) => m.id === modelId);
                    return (
                      <SelectItem key={modelId} value={modelId}>
                        {curated?.label ?? modelId}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        <p className="mt-2.5 text-[11px] text-muted-foreground">{definition.docsHint}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button
          type="button"
          size="sm"
          disabled={!canManage || saving || testing}
          onClick={saveOrUpdate}
          className="whitespace-nowrap shrink-0"
        >
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          {credential ? "Update Credentials" : "Save Configuration"}
        </Button>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canManage || testing || saving}
          onClick={handleTest}
          className="whitespace-nowrap shrink-0"
        >
          {testing ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5" />}
          {testing ? "Testing…" : "Test Connection"}
        </Button>

        {definition.supportsOAuth ? (
          credential?.metadata.oauthConnected ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canManage || oauthBusy}
              onClick={handleGoogleOAuthDisconnect}
              className="whitespace-nowrap shrink-0"
            >
              <Unplug className="size-3.5" /> Disconnect Google
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!canManage || oauthBusy}
              onClick={handleGoogleOAuthConnect}
              className="whitespace-nowrap shrink-0"
            >
              {oauthBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ExternalLink className="size-3.5" />
              )}
              Connect Google Account
            </Button>
          )
        ) : null}

        {definition.category === "ai_provider" &&
        effectiveStatus === "connected" &&
        !isDefaultAiProvider &&
        onSetDefaultAi ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={!canManage}
            onClick={() =>
              onSetDefaultAi(
                definition.slug as AiProviderSlug,
                formatQualifiedModelId(
                  definition.slug as AiProviderSlug,
                  selectedModel || definition.defaultModel || "",
                ),
              )
            }
            className="whitespace-nowrap shrink-0"
          >
            Set as Default
          </Button>
        ) : null}

        {credential && canManage ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={deleting}
                className="ml-auto text-destructive hover:text-destructive whitespace-nowrap shrink-0"
              >
                <Trash2 className="size-3.5" /> Remove
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {definition.name} credentials?</AlertDialogTitle>
                <AlertDialogDescription>
                  {hasSavedSecrets
                    ? `This permanently deletes the encrypted ${definition.name} API credentials from this workspace. Workflows and AI agents using ${definition.name} will stop until new credentials are saved.`
                    : `This removes the stored configuration for ${definition.name}.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting ? "Removing…" : "Remove Credentials"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    </article>
  );
}
