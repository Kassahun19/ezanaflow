import {
  Bot,
  Check,
  Copy,
  Download,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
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
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_AGENT_MODEL,
  findModel,
  modelLabel,
  type ConnectedModelId,
} from "@/lib/agent-models";
import { aiBuildAgent, runAgentChat } from "@/lib/ai/studio.functions";
import { getAuthHeaders } from "@/lib/credentials-client";
import {
  loadAgentChats,
  loadStudioAgents,
  makeId,
  recordFreeCreditUsage,
  saveAgentChats,
  saveStudioAgents,
  triggerCreditsExhaustedPrompt,
} from "@/lib/studio-store";
import { AGENT_STARTER_TEMPLATES } from "@/lib/studio-templates";
import type { AgentMessageItem, StudioAgent } from "@/lib/studio-types";
import { useWorkspaceAiConfig } from "@/lib/use-workspace-ai-config";
import { cn } from "@/lib/utils";

import { ModelSelectItems } from "./model-select-items";
import { ProviderConfigNotice } from "./provider-config-notice";

const AVAILABLE_TOOLS = [
  "Telegram Bot",
  "WhatsApp Business",
  "Gmail",
  "Google Sheets",
  "Google Calendar",
  "Google Drive",
  "HTTP Request",
  "Knowledge Base Search",
  "PostgreSQL",
  "Chapa Payment Status",
] as const;

const ARCHITECT_IDEAS = [
  "Customer support agent for an Addis Ababa shop answering Bole delivery and Telebirr/Chapa questions in English and Amharic.",
  "Office Intelligence agent that summarizes memos, drafts polite Gmail replies, and organizes tasks for Google Sheets.",
  "B2B sales qualifier that collects company size, workflow goals, and recommends Starter, Pro, or Business plans.",
] as const;

export function AgentBuilder({
  organizationId,
  userId,
  showCreditPrompt = true,
}: {
  organizationId?: string;
  userId?: string;
  showCreditPrompt?: boolean;
}) {
  const aiConfig = useWorkspaceAiConfig(organizationId);
  const [agents, setAgents] = useState<StudioAgent[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [chats, setChats] = useState<Record<string, AgentMessageItem[]>>({});

  const [buildMode, setBuildMode] = useState<"ai" | "manual">("ai");
  const [rightTab, setRightTab] = useState<"configure" | "playground" | "json">("configure");

  const [aiPrompt, setAiPrompt] = useState("");
  const [architectModel, setArchitectModel] = useState<ConnectedModelId>(DEFAULT_AGENT_MODEL);
  const [generating, setGenerating] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [copied, setCopied] = useState(false);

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
    const initial = loadStudioAgents();
    setAgents(initial);
    setSelectedId((prev) => prev || initial[0]?.id || "");
    setChats(loadAgentChats());
  }, []);

  useEffect(() => {
    const onSwitchModel = (ev: Event) => {
      const modelId = (ev as CustomEvent<ConnectedModelId>).detail;
      if (!modelId) return;
      setArchitectModel(modelId);
      setAgents((prev) => {
        if (!selectedId) return prev;
        const next = prev.map((a) =>
          a.id === selectedId ? { ...a, model: modelId, updatedAt: new Date().toISOString() } : a,
        );
        saveStudioAgents(next);
        return next;
      });
    };
    window.addEventListener(SWITCH_MODEL_EVENT, onSwitchModel);
    return () => window.removeEventListener(SWITCH_MODEL_EVENT, onSwitchModel);
  }, [selectedId]);

  useEffect(() => {
    if (!organizationId) return;
    supabase
      .from("agents")
      .select("id, name, description, instructions, greeting, model, status, updated_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        setAgents((prev) => {
          const byRemote = new Set(prev.map((a) => a.remoteId).filter(Boolean));
          const merged = [...prev];
          for (const row of data) {
            if (!byRemote.has(row.id)) {
              merged.unshift({
                id: `remote_${row.id}`,
                remoteId: row.id,
                name: row.name,
                description: row.description,
                instructions: row.instructions,
                greeting: row.greeting,
                model: (findModel(row.model)?.id ?? DEFAULT_AGENT_MODEL) as ConnectedModelId,
                status: row.status === "active" ? "active" : "draft",
                tools: [],
                knowledge: "",
                guardrails: "",
                samplePrompts: [],
                updatedAt: row.updated_at,
              });
            }
          }
          saveStudioAgents(merged);
          return merged;
        });
      });
  }, [organizationId]);

  const activeAgent = agents.find((a) => a.id === selectedId) ?? agents[0];

  function updateAgents(next: StudioAgent[]) {
    setAgents(next);
    saveStudioAgents(next);
  }

  function updateActive(patch: Partial<StudioAgent>) {
    if (!activeAgent) return;
    const updated: StudioAgent = {
      ...activeAgent,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    updateAgents(agents.map((a) => (a.id === activeAgent.id ? updated : a)));
  }

  async function syncRemote(agent: StudioAgent) {
    if (!organizationId || !userId) return;
    try {
      if (agent.remoteId) {
        const { error } = await supabase
          .from("agents")
          .update({
            name: agent.name,
            description: agent.description,
            instructions: agent.instructions,
            greeting: agent.greeting,
            model: agent.model,
          })
          .eq("id", agent.remoteId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("agents")
          .insert({
            organization_id: organizationId,
            created_by: userId,
            name: agent.name,
            description: agent.description,
            instructions: agent.instructions,
            greeting: agent.greeting,
            model: agent.model,
          })
          .select("id")
          .single();
        if (error) throw error;
        if (data?.id) {
          updateAgents(
            agents.map((a) => (a.id === agent.id ? { ...agent, remoteId: data.id } : a)),
          );
        }
      }
      toast.success("Agent saved to workspace.");
    } catch {
      toast.success("Agent saved locally.");
    }
  }

  function createBlankAgent() {
    const newAgent: StudioAgent = {
      id: makeId("agent"),
      name: "Untitled AI Agent",
      description: "Describe what this assistant handles.",
      instructions:
        "You are a helpful AI assistant. Answer clearly, rely only on verified facts provided to you, and ask clarifying questions when details are missing.",
      greeting: "Hello! How can I help you today?",
      model: DEFAULT_AGENT_MODEL,
      status: "active",
      tools: ["Knowledge Base Search"],
      knowledge: "",
      guardrails: "Never fabricate order numbers, pricing, or unsupported claims.",
      samplePrompts: ["What can you help me with?"],
      updatedAt: new Date().toISOString(),
    };
    const next = [newAgent, ...agents];
    updateAgents(next);
    setSelectedId(newAgent.id);
    setBuildMode("manual");
    setRightTab("configure");
    toast.success("New blank agent created.");
  }

  function createFromTemplate(tpl: (typeof AGENT_STARTER_TEMPLATES)[number]) {
    const newAgent: StudioAgent = {
      ...tpl,
      id: makeId("agent"),
      updatedAt: new Date().toISOString(),
    };
    const next = [newAgent, ...agents];
    updateAgents(next);
    setSelectedId(newAgent.id);
    setRightTab("playground");
    toast.success(`Loaded "${tpl.name}".`);
  }

  async function deleteAgent(id: string) {
    const target = agents.find((a) => a.id === id);
    if (target?.remoteId && organizationId) {
      await supabase.from("agents").delete().eq("id", target.remoteId);
    }
    const next = agents.filter((a) => a.id !== id);
    updateAgents(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? "");
    }
    toast.success("Agent deleted.");
  }

  async function handleAiBuild(event: FormEvent) {
    event.preventDefault();
    const prompt = aiPrompt.trim();
    if (prompt.length < 5) {
      toast.error("Describe what your agent should do in a sentence or two.");
      return;
    }
    const validationErr = aiConfig.validateBeforeRun(architectModel);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }
    setGenerating(true);
    try {
      const targetModel = activeAgent?.model ?? architectModel;
      const headers = await getAuthHeaders();
      const result = await aiBuildAgent({
        data: {
          prompt,
          architectModel,
          targetModel,
          organizationId: aiConfig.organizationId,
        },
        headers,
      });
      if ("error" in result) {
        if (result.errorCode === "CREDITS_EXHAUSTED") {
          triggerCreditsExhaustedPrompt(result.error, architectModel);
        }
        toast.error(result.error);
        return;
      }
      if (findModel(architectModel)?.tier === "free") {
        recordFreeCreditUsage(architectModel);
      }
      const created: StudioAgent = {
        id: makeId("agent"),
        name: result.agent.name,
        description: result.agent.description,
        instructions: result.agent.instructions,
        greeting: result.agent.greeting,
        model: result.agent.model,
        status: "active",
        tools: result.agent.tools,
        knowledge: result.agent.knowledge,
        guardrails: result.agent.guardrails,
        samplePrompts: result.agent.samplePrompts,
        updatedAt: new Date().toISOString(),
      };
      const next = [created, ...agents];
      updateAgents(next);
      setSelectedId(created.id);
      setRightTab("configure");
      setAiPrompt("");
      toast.success(`Built "${created.name}" with ${modelLabel(architectModel)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate agent.");
    } finally {
      setGenerating(false);
    }
  }

  function toggleTool(tool: string) {
    if (!activeAgent) return;
    const exists = activeAgent.tools.includes(tool);
    updateActive({
      tools: exists ? activeAgent.tools.filter((t) => t !== tool) : [...activeAgent.tools, tool],
    });
  }

  async function sendMessage(textToSend?: string) {
    if (!activeAgent) return;
    const text = (textToSend ?? chatInput).trim();
    if (!text || chatBusy) return;

    const currentHistory = chats[activeAgent.id] ?? [];
    const userMsg: AgentMessageItem = {
      id: makeId("msg"),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...currentHistory, userMsg];
    const nextChats = { ...chats, [activeAgent.id]: nextHistory };
    setChats(nextChats);
    saveAgentChats(nextChats);
    if (!textToSend) setChatInput("");

    const validationErr = aiConfig.validateBeforeRun(activeAgent.model);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }

    setChatBusy(true);
    try {
      const headers = await getAuthHeaders();
      const result = await runAgentChat({
        data: {
          name: activeAgent.name,
          instructions: activeAgent.instructions,
          model: activeAgent.model,
          tools: activeAgent.tools,
          knowledge: activeAgent.knowledge,
          guardrails: activeAgent.guardrails,
          turns: currentHistory.slice(-16).map((m) => ({ role: m.role, content: m.content })),
          message: text,
          organizationId: aiConfig.organizationId,
        },
        headers,
      });
      if ("error" in result) {
        if (result.errorCode === "CREDITS_EXHAUSTED") {
          triggerCreditsExhaustedPrompt(result.error, activeAgent.model);
        }
        toast.error(result.error);
        return;
      }
      if (findModel(activeAgent.model)?.tier === "free") {
        recordFreeCreditUsage(activeAgent.model);
      }
      const assistantMsg: AgentMessageItem = {
        id: makeId("msg"),
        role: "assistant",
        content: result.reply,
        model: activeAgent.model,
        createdAt: new Date().toISOString(),
      };
      const updatedChats = {
        ...nextChats,
        [activeAgent.id]: [...nextHistory, assistantMsg],
      };
      setChats(updatedChats);
      saveAgentChats(updatedChats);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to run agent.");
    } finally {
      setChatBusy(false);
    }
  }

  function clearPlayground() {
    if (!activeAgent) return;
    const nextChats = { ...chats, [activeAgent.id]: [] };
    setChats(nextChats);
    saveAgentChats(nextChats);
  }

  function downloadAgentJson() {
    if (!activeAgent) return;
    const blob = new Blob([JSON.stringify(activeAgent, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeAgent.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "agent"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function copyJson() {
    if (!activeAgent) return;
    navigator.clipboard.writeText(JSON.stringify(activeAgent, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const activeMessages = activeAgent ? (chats[activeAgent.id] ?? []) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Your AI Agents</h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {agents.length} {agents.length === 1 ? "agent" : "agents"}
            </p>
          </div>
          <Button size="sm" onClick={createBlankAgent} className="whitespace-nowrap shrink-0">
            <Plus className="size-4" /> New
          </Button>
        </div>

        <div className="space-y-1.5">
          {agents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
              No agents yet. Create one manually or describe your business goal to the AI Architect.
            </p>
          ) : (
            agents.map((agent) => {
              const active = agent.id === activeAgent?.id;
              return (
                <div
                  key={agent.id}
                  className={cn(
                    "group flex items-start justify-between gap-2 rounded-xl border p-2.5 transition-colors",
                    active
                      ? "border-primary bg-accent/60"
                      : "border-transparent hover:border-border hover:bg-muted/50",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(agent.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium">{agent.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {modelLabel(agent.model)} · {agent.status === "active" ? "Active" : "Draft"}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${agent.name}`}
                    onClick={() => deleteAgent(agent.id)}
                    className="rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-border pt-4">
          <p className="text-xs font-semibold text-muted-foreground">Starter Templates</p>
          <div className="mt-2 space-y-1.5">
            {AGENT_STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => createFromTemplate(tpl)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-primary"
              >
                <span className="block font-medium">{tpl.name}</span>
                <span className="mt-0.5 block truncate text-muted-foreground">
                  {tpl.description}
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <div className="space-y-6">
        <ProviderConfigNotice aiConfig={aiConfig} />
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="text-base font-semibold">Build Mode</h2>
              <p className="text-xs text-muted-foreground">
                Auto-generate an agent with AI models or craft every field manually.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-border bg-muted p-1">
              <button
                type="button"
                onClick={() => setBuildMode("ai")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors",
                  buildMode === "ai"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Sparkles className="size-3.5" /> Build with AI
              </button>
              <button
                type="button"
                onClick={() => setBuildMode("manual")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors",
                  buildMode === "manual"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <SlidersHorizontal className="size-3.5" /> Manual Builder
              </button>
            </div>
          </div>

          {buildMode === "ai" ? (
            <form onSubmit={handleAiBuild} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
                <div className="grid gap-1.5">
                  <Label htmlFor="ai-agent-prompt">Describe the agent you want to build</Label>
                  <Textarea
                    id="ai-agent-prompt"
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="e.g. Build an agent for our Addis Ababa clinic that books appointments, answers service hours in Amharic & English, and logs bookings to Google Sheets."
                  />
                </div>
                <div className="grid content-start gap-1.5">
                  <Label htmlFor="architect-model">AI Architect Model</Label>
                  <Select
                    value={architectModel}
                    onValueChange={(v) => setArchitectModel(v as ConnectedModelId)}
                  >
                    <SelectTrigger id="architect-model">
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
                  <Button type="submit" disabled={generating} className="mt-2 w-full">
                    {generating ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Generating…
                      </>
                    ) : (
                      <>
                        <Wand2 className="size-4" /> Generate Agent
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {ARCHITECT_IDEAS.map((idea, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAiPrompt(idea)}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    {idea.slice(0, 74)}…
                  </button>
                ))}
              </div>
            </form>
          ) : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Edit every instruction, model, tool, knowledge snippet, and guardrail below, or
                start a fresh agent.
              </p>
              <Button variant="outline" size="sm" onClick={createBlankAgent}>
                <Plus className="size-4" /> Create blank agent
              </Button>
            </div>
          )}
        </div>

        {activeAgent ? (
          <div className="rounded-2xl border border-border bg-card shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold">{activeAgent.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {modelLabel(activeAgent.model)} · {activeAgent.tools.length} tools ·{" "}
                  {activeAgent.status === "active" ? "Active" : "Draft"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-border bg-muted p-1">
                  {(
                    [
                      ["configure", "Configure", SlidersHorizontal],
                      ["playground", "Test & Chat", MessageSquare],
                      ["json", "Blueprint JSON", Bot],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRightTab(id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors",
                        rightTab === id
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className="size-3.5" /> {label}
                    </button>
                  ))}
                </div>
                {organizationId ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => syncRemote(activeAgent)}
                    className="whitespace-nowrap shrink-0"
                  >
                    Save to Workspace
                  </Button>
                ) : null}
              </div>
            </div>

            {rightTab === "configure" ? (
              <div className="grid gap-5 p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="agent-name">Agent name</Label>
                    <Input
                      id="agent-name"
                      maxLength={80}
                      value={activeAgent.name}
                      onChange={(e) => updateActive({ name: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="agent-model">Model (Free &amp; Paid AI Models)</Label>
                    <Select
                      value={activeAgent.model}
                      onValueChange={(v) => updateActive({ model: v as ConnectedModelId })}
                    >
                      <SelectTrigger id="agent-model">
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
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                  <div className="grid gap-1.5">
                    <Label htmlFor="agent-description">Short description</Label>
                    <Input
                      id="agent-description"
                      maxLength={300}
                      value={activeAgent.description}
                      onChange={(e) => updateActive({ description: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="agent-status">Status</Label>
                    <Select
                      value={activeAgent.status}
                      onValueChange={(v) => updateActive({ status: v as "draft" | "active" })}
                    >
                      <SelectTrigger id="agent-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="draft">Draft</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="agent-instructions">System instructions &amp; persona</Label>
                  <Textarea
                    id="agent-instructions"
                    rows={5}
                    maxLength={8000}
                    value={activeAgent.instructions}
                    onChange={(e) => updateActive({ instructions: e.target.value })}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="agent-greeting">Opening greeting</Label>
                    <Textarea
                      id="agent-greeting"
                      rows={3}
                      maxLength={500}
                      value={activeAgent.greeting}
                      onChange={(e) => updateActive({ greeting: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="agent-guardrails">Guardrails &amp; escalation limits</Label>
                    <Textarea
                      id="agent-guardrails"
                      rows={3}
                      maxLength={1000}
                      value={activeAgent.guardrails}
                      onChange={(e) => updateActive({ guardrails: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label>Tools &amp; Workspace Integrations</Label>
                  <div className="flex flex-wrap gap-2">
                    {AVAILABLE_TOOLS.map((tool) => {
                      const on = activeAgent.tools.includes(tool);
                      return (
                        <button
                          key={tool}
                          type="button"
                          onClick={() => toggleTool(tool)}
                          aria-pressed={on}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                            on
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-background text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {on ? <Check className="size-3.5 text-primary" /> : null}
                          {tool}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="agent-knowledge">
                    Business Knowledge Base (FAQs, prices, policies)
                  </Label>
                  <Textarea
                    id="agent-knowledge"
                    rows={4}
                    maxLength={4000}
                    value={activeAgent.knowledge}
                    onChange={(e) => updateActive({ knowledge: e.target.value })}
                    placeholder="Paste product prices, branch hours, return policies, or course notes..."
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <p className="text-xs text-muted-foreground">
                    Changes are saved automatically to your workspace.
                  </p>
                  <Button onClick={() => setRightTab("playground")}>
                    <MessageSquare className="size-4" /> Test in Playground
                  </Button>
                </div>
              </div>
            ) : rightTab === "playground" ? (
              <div className="flex flex-col p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Live execution using{" "}
                    <span className="font-medium text-foreground">
                      {modelLabel(activeAgent.model)}
                    </span>
                  </p>
                  <Button variant="outline" size="sm" onClick={clearPlayground}>
                    <RotateCcw className="size-3.5" /> Reset chat
                  </Button>
                </div>

                <div className="flex min-h-[320px] max-h-[440px] flex-col gap-3 overflow-y-auto rounded-xl border border-border bg-background p-4">
                  {activeAgent.greeting ? (
                    <div className="max-w-[85%] self-start rounded-xl border border-border bg-card px-4 py-2.5 text-sm">
                      <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                        {activeAgent.name} · Greeting
                      </p>
                      <p className="whitespace-pre-wrap">{activeAgent.greeting}</p>
                    </div>
                  ) : null}
                  {activeMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        "max-w-[85%] rounded-xl px-4 py-2.5 text-sm",
                        msg.role === "user"
                          ? "self-end bg-primary text-primary-foreground"
                          : "self-start border border-border bg-card text-foreground",
                      )}
                    >
                      {msg.role === "assistant" ? (
                        <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                          {activeAgent.name} · {msg.model ? modelLabel(msg.model) : "AI"}
                        </p>
                      ) : null}
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  ))}
                  {chatBusy ? (
                    <div className="inline-flex items-center gap-2 self-start rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" /> Thinking…
                    </div>
                  ) : null}
                </div>

                {activeAgent.samplePrompts.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {activeAgent.samplePrompts.map((sample, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={chatBusy}
                        onClick={() => sendMessage(sample)}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                ) : null}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="mt-4 flex gap-2"
                >
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Message ${activeAgent.name}…`}
                    disabled={chatBusy}
                  />
                  <Button type="submit" disabled={chatBusy || !chatInput.trim()}>
                    <Send className="size-4" /> Send
                  </Button>
                </form>
              </div>
            ) : (
              <div className="p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Portable JSON specification for this agent.
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={copyJson}>
                      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      {copied ? "Copied" : "Copy JSON"}
                    </Button>
                    <Button size="sm" onClick={downloadAgentJson}>
                      <Download className="size-3.5" /> Download JSON
                    </Button>
                  </div>
                </div>
                <pre className="max-h-[420px] overflow-auto rounded-xl border border-border bg-background p-4 font-mono text-xs">
                  {JSON.stringify(activeAgent, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ) : null}
      </div>
      {showCreditPrompt ? <CreditsPrompt showBanner={false} /> : null}
    </div>
  );
}
