import { Check, Loader2, Play, Plug, Plus, Sparkles, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CreditsPrompt, SWITCH_MODEL_EVENT } from "@/components/dashboard/credits-prompt";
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
import { DEFAULT_AGENT_MODEL, findModel, type ConnectedModelId } from "@/lib/agent-models";
import { aiBuildIntegration, testHttpIntegration } from "@/lib/ai/studio.functions";
import { getAuthHeaders } from "@/lib/credentials-client";
import {
  loadStudioIntegrations,
  makeId,
  recordFreeCreditUsage,
  saveStudioIntegrations,
  triggerCreditsExhaustedPrompt,
} from "@/lib/studio-store";
import type { IntegrationCategory, StudioIntegration } from "@/lib/studio-types";
import { useWorkspaceAiConfig } from "@/lib/use-workspace-ai-config";
import { cn } from "@/lib/utils";

import { ModelSelectItems } from "./model-select-items";
import { ProviderConfigNotice } from "./provider-config-notice";

const INTEGRATION_IDEAS = [
  "Connect WhatsApp Cloud API to send order confirmation messages to customers.",
  "Create a Slack Incoming Webhook connector for urgent customer support alerts.",
  "Connect an open currency exchange REST API using GET to read live ETB rates.",
] as const;

export function IntegrationsStudio({
  organizationId,
  showCreditPrompt = true,
}: {
  organizationId?: string;
  showCreditPrompt?: boolean;
} = {}) {
  const aiConfig = useWorkspaceAiConfig(organizationId);
  const [integrations, setIntegrations] = useState<StudioIntegration[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  const [aiPrompt, setAiPrompt] = useState("");
  const [architectModel, setArchitectModel] = useState<ConnectedModelId>(DEFAULT_AGENT_MODEL);
  const [generating, setGenerating] = useState(false);

  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!aiConfig.isWorkspaceScoped || aiConfig.isLoading) return;
    if (!aiConfig.canSelectModel(architectModel)) {
      setArchitectModel(aiConfig.defaultModel);
    } else if (
      aiConfig.defaultModel &&
      architectModel === DEFAULT_AGENT_MODEL &&
      !aiConfig.geminiConfigured
    ) {
      setArchitectModel(aiConfig.defaultModel);
    }
  }, [
    aiConfig.isWorkspaceScoped,
    aiConfig.isLoading,
    aiConfig.defaultModel,
    aiConfig.geminiConfigured,
    aiConfig,
    architectModel,
  ]);

  useEffect(() => {
    const initial = loadStudioIntegrations();
    setIntegrations(initial);
    setSelectedId((prev) => prev || initial[0]?.id || "");
  }, []);

  useEffect(() => {
    const onSwitchModel = (ev: Event) => {
      const modelId = (ev as CustomEvent<ConnectedModelId>).detail;
      if (modelId) setArchitectModel(modelId);
    };
    window.addEventListener(SWITCH_MODEL_EVENT, onSwitchModel);
    return () => window.removeEventListener(SWITCH_MODEL_EVENT, onSwitchModel);
  }, []);

  const active = integrations.find((i) => i.id === selectedId) ?? integrations[0];

  function updateIntegrations(next: StudioIntegration[]) {
    setIntegrations(next);
    saveStudioIntegrations(next);
  }

  function updateActive(patch: Partial<StudioIntegration>) {
    if (!active) return;
    const updated: StudioIntegration = {
      ...active,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    updateIntegrations(integrations.map((i) => (i.id === active.id ? updated : i)));
  }

  function createBlank() {
    const item: StudioIntegration = {
      id: makeId("int"),
      name: "Custom HTTP Connector",
      service: "HTTP API",
      category: "Developer",
      authType: "Bearer Token",
      method: "POST",
      endpointTemplate: "https://httpbin.org/post",
      headersJson: '{\n  "Content-Type": "application/json"\n}',
      payloadTemplate: '{\n  "source": "EzanaFlow",\n  "status": "ok"\n}',
      description: "Custom REST API or webhook connector.",
      connected: false,
      updatedAt: new Date().toISOString(),
    };
    const next = [item, ...integrations];
    updateIntegrations(next);
    setSelectedId(item.id);
    toast.success("Created new connector.");
  }

  function removeItem(id: string) {
    const next = integrations.filter((i) => i.id !== id);
    updateIntegrations(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? "");
    }
    toast.success("Connector deleted.");
  }

  async function handleAiBuild(event: FormEvent) {
    event.preventDefault();
    const prompt = aiPrompt.trim();
    if (prompt.length < 4) {
      toast.error("Describe the integration or API you want to connect.");
      return;
    }
    const validationErr = aiConfig.validateBeforeRun(architectModel);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }
    setGenerating(true);
    try {
      const headers = await getAuthHeaders();
      const res = await aiBuildIntegration({
        data: { prompt, architectModel, organizationId: aiConfig.organizationId },
        headers,
      });
      if ("error" in res) {
        if (res.errorCode === "CREDITS_EXHAUSTED") {
          triggerCreditsExhaustedPrompt(res.error, architectModel);
        }
        toast.error(res.error);
        return;
      }
      if (findModel(architectModel)?.tier === "free") {
        recordFreeCreditUsage(architectModel);
      }
      const created: StudioIntegration = {
        id: makeId("int"),
        ...res.integration,
        connected: false,
        updatedAt: new Date().toISOString(),
      };
      const next = [created, ...integrations];
      updateIntegrations(next);
      setSelectedId(created.id);
      setAiPrompt("");
      toast.success(`Generated "${created.name}" connector.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate integration.");
    } finally {
      setGenerating(false);
    }
  }

  async function runEndpointTest() {
    if (!active || testing) return;
    if (active.endpointTemplate.includes("{{")) {
      toast.error(
        "Replace {{PLACEHOLDER}} tokens in the endpoint URL with a real test URL (e.g. https://httpbin.org/post) before testing.",
      );
      return;
    }
    setTesting(true);
    try {
      const res = await testHttpIntegration({
        data: {
          url: active.endpointTemplate,
          method: active.method,
          headersJson: active.headersJson,
          body: active.payloadTemplate,
        },
      });
      if ("error" in res) {
        toast.error(res.error);
        updateActive({ lastTestOutput: res.error });
        return;
      }
      const formatted = `HTTP ${res.status} ${res.statusText} (${res.durationMs}ms)\n\n${res.body}`;
      updateActive({
        lastTestStatus: res.status,
        lastTestOutput: formatted,
        connected: res.status >= 200 && res.status < 400 ? true : active.connected,
      });
      toast.success(`Received HTTP ${res.status} (${res.durationMs}ms).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Connectors</h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {integrations.length} configured
            </p>
          </div>
          <Button size="sm" onClick={createBlank} className="whitespace-nowrap shrink-0">
            <Plus className="size-4" /> New
          </Button>
        </div>

        <div className="space-y-1.5">
          {integrations.map((item) => (
            <div
              key={item.id}
              className={cn(
                "group flex items-start justify-between gap-2 rounded-xl border p-2.5 transition-colors",
                item.id === active?.id
                  ? "border-primary bg-accent/60"
                  : "border-transparent hover:border-border hover:bg-muted/50",
              )}
            >
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {item.service} · {item.connected ? "Tested" : item.authType}
                </p>
              </button>
              <button
                type="button"
                aria-label={`Delete ${item.name}`}
                onClick={() => removeItem(item.id)}
                className="rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      <div className="space-y-6">
        <ProviderConfigNotice aiConfig={aiConfig} />
        <form
          onSubmit={handleAiBuild}
          className="rounded-2xl border border-border bg-card p-5 shadow-soft"
        >
          <h2 className="inline-flex items-center gap-1.5 text-base font-semibold">
            <Sparkles className="size-4 text-primary" /> AI Integration Generator
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Generate REST endpoints, auth headers, and JSON payloads for any business tool using AI.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_240px]">
            <Textarea
              rows={2}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Connect WhatsApp Business API to send invoice alerts when an order is paid."
            />
            <div className="grid content-start gap-2">
              <Select
                value={architectModel}
                onValueChange={(v) => setArchitectModel(v as ConnectedModelId)}
              >
                <SelectTrigger aria-label="Integration generator AI model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <ModelSelectItems
                    configuredProviders={
                      aiConfig.isWorkspaceScoped ? aiConfig.configuredProviders : undefined
                    }
                    dynamicModelsByProvider={aiConfig.dynamicModelsByProvider}
                  />
                </SelectContent>
              </Select>
              <Button type="submit" disabled={generating}>
                {generating ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Generating…
                  </>
                ) : (
                  <>
                    <Wand2 className="size-4" /> Build Connector
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {INTEGRATION_IDEAS.map((idea, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setAiPrompt(idea)}
                className="rounded-lg border border-border bg-background px-2.5 py-1 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                {idea.slice(0, 72)}…
              </button>
            ))}
          </div>
        </form>

        {active ? (
          <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Plug className="size-4 text-primary" />
                  <h2 className="truncate text-lg font-semibold">{active.name}</h2>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {active.service} · {active.category} · {active.authType}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={active.connected ? "secondary" : "outline"}
                  onClick={() => updateActive({ connected: !active.connected })}
                >
                  {active.connected ? <Check className="size-3.5" /> : null}
                  {active.connected ? "Active Connector" : "Mark Active"}
                </Button>
                <Button type="button" size="sm" onClick={runEndpointTest} disabled={testing}>
                  {testing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  {testing ? "Testing…" : "Test Endpoint"}
                </Button>
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="int-name">Connector name</Label>
                  <Input
                    id="int-name"
                    value={active.name}
                    onChange={(e) => updateActive({ name: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="int-service">Service</Label>
                  <Input
                    id="int-service"
                    value={active.service}
                    onChange={(e) => updateActive({ service: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="int-category">Category</Label>
                  <Select
                    value={active.category}
                    onValueChange={(v) => updateActive({ category: v as IntegrationCategory })}
                  >
                    <SelectTrigger id="int-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        [
                          "Messaging",
                          "Workspace",
                          "AI Models",
                          "Data & Payments",
                          "Developer",
                        ] as const
                      ).map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                <div className="grid gap-1.5">
                  <Label htmlFor="int-method">Method</Label>
                  <Select
                    value={active.method}
                    onValueChange={(v) =>
                      updateActive({ method: v as StudioIntegration["method"] })
                    }
                  >
                    <SelectTrigger id="int-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["GET", "POST", "PUT", "PATCH"] as const).map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="int-url">Endpoint URL</Label>
                  <Input
                    id="int-url"
                    className="font-mono text-xs"
                    value={active.endpointTemplate}
                    onChange={(e) => updateActive({ endpointTemplate: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="int-headers">Headers JSON</Label>
                  <Textarea
                    id="int-headers"
                    rows={5}
                    className="font-mono text-xs"
                    value={active.headersJson}
                    onChange={(e) => updateActive({ headersJson: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="int-payload">Payload Template JSON</Label>
                  <Textarea
                    id="int-payload"
                    rows={5}
                    className="font-mono text-xs"
                    value={active.payloadTemplate}
                    onChange={(e) => updateActive({ payloadTemplate: e.target.value })}
                  />
                </div>
              </div>

              {active.lastTestOutput ? (
                <div className="grid gap-1.5 border-t border-border pt-4">
                  <Label>Latest Test Response</Label>
                  <pre className="max-h-56 overflow-auto rounded-xl border border-border bg-background p-3 font-mono text-xs whitespace-pre-wrap">
                    {active.lastTestOutput}
                  </pre>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      {showCreditPrompt ? <CreditsPrompt showBanner={false} /> : null}
    </div>
  );
}
