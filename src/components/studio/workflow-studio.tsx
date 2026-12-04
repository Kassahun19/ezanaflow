import {
  Bot,
  Check,
  Code2,
  Database,
  Download,
  GitBranch,
  Globe,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  Play,
  Plus,
  Send,
  Sparkles,
  Table2,
  Trash2,
  Wand2,
  Webhook,
  Workflow,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { CreditsPrompt, SWITCH_MODEL_EVENT } from "@/components/dashboard/credits-prompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_AGENT_MODEL,
  findModel,
  modelLabel,
  type ConnectedModelId,
} from "@/lib/agent-models";
import { aiBuildWorkflow, runWorkflowAiNode, testHttpIntegration } from "@/lib/ai/studio.functions";
import { getAuthHeaders } from "@/lib/credentials-client";
import {
  exportWorkflowToN8nJson,
  loadStudioWorkflows,
  makeId,
  recordFreeCreditUsage,
  saveStudioWorkflows,
  triggerCreditsExhaustedPrompt,
} from "@/lib/studio-store";
import { WORKFLOW_STARTER_TEMPLATES } from "@/lib/studio-templates";
import type {
  NodeExecutionResult,
  StudioWorkflow,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeKind,
  WorkflowNodeType,
} from "@/lib/studio-types";
import { useWorkspaceAiConfig } from "@/lib/use-workspace-ai-config";
import { cn } from "@/lib/utils";

import { ModelSelectItems } from "./model-select-items";
import { ProviderConfigNotice } from "./provider-config-notice";

const NODE_PALETTE: readonly {
  type: WorkflowNodeType;
  kind: WorkflowNodeKind;
  label: string;
}[] = [
  { type: "webhook_trigger", kind: "Trigger", label: "Webhook Trigger" },
  { type: "telegram_trigger", kind: "Trigger", label: "Telegram Trigger" },
  { type: "schedule_trigger", kind: "Trigger", label: "Schedule Trigger" },
  { type: "ai_agent", kind: "AI", label: "AI Agent" },
  { type: "llm_prompt", kind: "AI", label: "LLM Prompt" },
  { type: "text_classifier", kind: "AI", label: "Text Classifier" },
  { type: "summarizer", kind: "AI", label: "Summarizer" },
  { type: "if_else", kind: "Logic", label: "If / Else" },
  { type: "data_mapper", kind: "Data", label: "Data Mapper" },
  { type: "js_code", kind: "Data", label: "JavaScript Code" },
  { type: "telegram_send", kind: "Communication", label: "Telegram Message" },
  { type: "gmail_send", kind: "Communication", label: "Gmail Send" },
  { type: "whatsapp_send", kind: "Communication", label: "WhatsApp Send" },
  { type: "google_sheets", kind: "Integration", label: "Google Sheets" },
  { type: "http_request", kind: "Integration", label: "HTTP Request" },
  { type: "postgres_query", kind: "Integration", label: "PostgreSQL" },
];

const WORKFLOW_IDEAS = [
  "When a customer sends an order on Telegram, extract product, quantity and Bole address with AI, log to Google Sheets, and reply.",
  "When a webhook receives a support ticket, classify urgency with AI; if high, alert team on WhatsApp and draft Gmail reply.",
  "Every morning at 8 AM, summarize yesterday's sales JSON and send an executive briefing on Telegram.",
] as const;

function nodeIcon(type: WorkflowNodeType): ReactNode {
  switch (type) {
    case "telegram_trigger":
    case "telegram_send":
      return <MessageCircle />;
    case "webhook_trigger":
    case "webhook_response":
      return <Webhook />;
    case "ai_agent":
    case "llm_prompt":
    case "text_classifier":
    case "summarizer":
      return <Bot />;
    case "if_else":
      return <GitBranch />;
    case "gmail_send":
      return <Mail />;
    case "whatsapp_send":
      return <Send />;
    case "google_sheets":
      return <Table2 />;
    case "http_request":
      return <Globe />;
    case "postgres_query":
      return <Database />;
    case "js_code":
    case "data_mapper":
      return <Code2 />;
    default:
      return <Workflow />;
  }
}

function topologicalOrder(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const adj = new Map<string, string[]>(nodes.map((n) => [n.id, []]));

  for (const e of edges) {
    if (byId.has(e.from) && byId.has(e.to)) {
      adj.get(e.from)!.push(e.to);
      inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
    }
  }

  const queue = nodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0).map((n) => n.id);
  const visited = new Set<string>();
  const ordered: WorkflowNode[] = [];

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = byId.get(id);
    if (node) ordered.push(node);
    for (const nextId of adj.get(id) ?? []) {
      const deg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, deg);
      if (deg <= 0) queue.push(nextId);
    }
  }

  for (const n of nodes) {
    if (!visited.has(n.id)) ordered.push(n);
  }
  return ordered;
}

export function WorkflowStudio({
  organizationId,
  showCreditPrompt = true,
}: {
  organizationId?: string;
  showCreditPrompt?: boolean;
} = {}) {
  const aiConfig = useWorkspaceAiConfig(organizationId);
  const [workflows, setWorkflows] = useState<StudioWorkflow[]>([]);
  const [selectedWfId, setSelectedWfId] = useState<string>("");
  const [selectedNodeId, setSelectedNodeId] = useState<string>("");
  const [connectFromId, setConnectFromId] = useState<string | null>(null);

  const [aiPrompt, setAiPrompt] = useState("");
  const [architectModel, setArchitectModel] = useState<ConnectedModelId>(DEFAULT_AGENT_MODEL);
  const [generating, setGenerating] = useState(false);

  const [inspectorTab, setInspectorTab] = useState<"node" | "run" | "n8n">("node");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<Record<string, NodeExecutionResult>>({});

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ id: string; moved: boolean } | null>(null);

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
    const initial = loadStudioWorkflows();
    setWorkflows(initial);
    if (initial[0]) {
      setSelectedWfId(initial[0].id);
      setSelectedNodeId(initial[0].nodes[0]?.id ?? "");
    }
  }, []);

  useEffect(() => {
    const onSwitchModel = (ev: Event) => {
      const modelId = (ev as CustomEvent<ConnectedModelId>).detail;
      if (!modelId) return;
      setArchitectModel(modelId);
    };
    window.addEventListener(SWITCH_MODEL_EVENT, onSwitchModel);
    return () => window.removeEventListener(SWITCH_MODEL_EVENT, onSwitchModel);
  }, []);

  const activeWf = workflows.find((w) => w.id === selectedWfId) ?? workflows[0];
  const activeNode = activeWf?.nodes.find((n) => n.id === selectedNodeId) ?? activeWf?.nodes[0];

  function updateWorkflows(next: StudioWorkflow[]) {
    setWorkflows(next);
    saveStudioWorkflows(next);
  }

  function updateActiveWf(patch: Partial<StudioWorkflow>) {
    if (!activeWf) return;
    const updated: StudioWorkflow = {
      ...activeWf,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    updateWorkflows(workflows.map((w) => (w.id === activeWf.id ? updated : w)));
  }

  function updateNode(nodeId: string, patch: Partial<WorkflowNode>) {
    if (!activeWf) return;
    updateActiveWf({
      nodes: activeWf.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
    });
  }

  function createBlankWorkflow() {
    const wf: StudioWorkflow = {
      id: makeId("wf"),
      name: "Untitled Automation",
      description: "Custom multi-step workflow.",
      status: "draft",
      triggerType: "Webhook",
      sampleInput:
        '{\n  "customer": "Dawit",\n  "message": "Requesting product quote for 20 units"\n}',
      nodes: [
        {
          id: "n1",
          type: "webhook_trigger",
          kind: "Trigger",
          label: "Webhook Trigger",
          x: 20,
          y: 50,
          settings: { Method: "POST", Path: "/hooks/inbound" },
        },
        {
          id: "n2",
          type: "ai_agent",
          kind: "AI",
          label: "AI Agent",
          x: 52,
          y: 50,
          model: DEFAULT_AGENT_MODEL,
          prompt: "Analyze the request and return JSON with { summary, priority, reply }.",
          settings: { Model: "Gemini 4 Hydrogen" },
        },
      ],
      edges: [{ id: "e1", from: "n1", to: "n2" }],
      updatedAt: new Date().toISOString(),
    };
    const next = [wf, ...workflows];
    updateWorkflows(next);
    setSelectedWfId(wf.id);
    setSelectedNodeId("n1");
    setResults({});
    toast.success("Created new workflow.");
  }

  function loadTemplate(tpl: (typeof WORKFLOW_STARTER_TEMPLATES)[number]) {
    const wf: StudioWorkflow = {
      ...tpl,
      id: makeId("wf"),
      updatedAt: new Date().toISOString(),
    };
    const next = [wf, ...workflows];
    updateWorkflows(next);
    setSelectedWfId(wf.id);
    setSelectedNodeId(wf.nodes[0]?.id ?? "");
    setResults({});
    toast.success(`Loaded "${wf.name}".`);
  }

  function deleteWorkflow(id: string) {
    const next = workflows.filter((w) => w.id !== id);
    updateWorkflows(next);
    if (selectedWfId === id) {
      setSelectedWfId(next[0]?.id ?? "");
      setSelectedNodeId(next[0]?.nodes[0]?.id ?? "");
      setResults({});
    }
    toast.success("Workflow deleted.");
  }

  async function handleAiBuildWorkflow(event: FormEvent) {
    event.preventDefault();
    const prompt = aiPrompt.trim();
    if (prompt.length < 5) {
      toast.error("Describe the automation you want to build.");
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
      const result = await aiBuildWorkflow({
        data: {
          prompt,
          architectModel,
          nodeModel: architectModel,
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
      const created: StudioWorkflow = {
        id: makeId("wf"),
        name: result.workflow.name,
        description: result.workflow.description,
        status: "active",
        triggerType: result.workflow.triggerType,
        sampleInput: result.workflow.sampleInput,
        nodes: result.workflow.nodes,
        edges: result.workflow.edges,
        updatedAt: new Date().toISOString(),
      };
      const next = [created, ...workflows];
      updateWorkflows(next);
      setSelectedWfId(created.id);
      setSelectedNodeId(created.nodes[0]?.id ?? "");
      setResults({});
      setAiPrompt("");
      toast.success(`Generated "${created.name}" (${created.nodes.length} steps).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate workflow.");
    } finally {
      setGenerating(false);
    }
  }

  function addNode(item: (typeof NODE_PALETTE)[number]) {
    if (!activeWf) return;
    const newId = makeId("n");
    const count = activeWf.nodes.length;
    const newNode: WorkflowNode = {
      id: newId,
      type: item.type,
      kind: item.kind,
      label: item.label,
      x: Math.min(86, 16 + (count % 4) * 22),
      y: count % 2 === 0 ? 35 : 68,
      ...(item.kind === "AI"
        ? { model: DEFAULT_AGENT_MODEL, prompt: "Process the incoming payload and return JSON." }
        : {}),
      ...(item.type === "if_else" ? { condition: 'priority == "high"' } : {}),
      ...(item.type === "http_request" ? { endpoint: "https://httpbin.org/post" } : {}),
      settings: { Step: item.label },
    };
    const nextEdges = activeNode
      ? [...activeWf.edges, { id: makeId("e"), from: activeNode.id, to: newId }]
      : activeWf.edges;
    updateActiveWf({ nodes: [...activeWf.nodes, newNode], edges: nextEdges });
    setSelectedNodeId(newId);
    setInspectorTab("node");
  }

  function removeNode(nodeId: string) {
    if (!activeWf) return;
    const nextNodes = activeWf.nodes.filter((n) => n.id !== nodeId);
    const nextEdges = activeWf.edges.filter((e) => e.from !== nodeId && e.to !== nodeId);
    updateActiveWf({ nodes: nextNodes, edges: nextEdges });
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(nextNodes[0]?.id ?? "");
    }
  }

  function removeEdge(edgeId: string) {
    if (!activeWf) return;
    updateActiveWf({ edges: activeWf.edges.filter((e) => e.id !== edgeId) });
  }

  function handleNodeClick(nodeId: string) {
    if (dragState.current?.moved) return;
    if (connectFromId && connectFromId !== nodeId && activeWf) {
      const exists = activeWf.edges.some((e) => e.from === connectFromId && e.to === nodeId);
      if (!exists) {
        updateActiveWf({
          edges: [...activeWf.edges, { id: makeId("e"), from: connectFromId, to: nodeId }],
        });
        toast.success("Connected step.");
      }
      setConnectFromId(null);
    }
    setSelectedNodeId(nodeId);
  }

  function startDrag(nodeId: string, clientX: number, clientY: number) {
    const box = canvasRef.current?.getBoundingClientRect();
    if (!box) return;
    dragState.current = { id: nodeId, moved: false };
    const startX = clientX;
    const startY = clientY;

    const onMove = (ev: PointerEvent) => {
      if (!dragState.current) return;
      if (Math.abs(ev.clientX - startX) > 4 || Math.abs(ev.clientY - startY) > 4) {
        dragState.current.moved = true;
      }
      const pctX = Math.max(8, Math.min(92, ((ev.clientX - box.left) / box.width) * 100));
      const pctY = Math.max(14, Math.min(86, ((ev.clientY - box.top) / box.height) * 100));
      updateNode(nodeId, { x: Math.round(pctX), y: Math.round(pctY) });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setTimeout(() => {
        dragState.current = null;
      }, 40);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  async function executeWorkflow() {
    if (!activeWf || running) return;
    setRunning(true);
    setInspectorTab("run");

    const order = topologicalOrder(activeWf.nodes, activeWf.edges);
    const initialResults: Record<string, NodeExecutionResult> = {};
    for (const n of order) {
      initialResults[n.id] = { nodeId: n.id, label: n.label, status: "idle" };
    }
    setResults(initialResults);

    const outputs = new Map<string, string>();
    let lastOutput = activeWf.sampleInput || "{}";

    for (const node of order) {
      setSelectedNodeId(node.id);
      setResults((prev) => ({
        ...prev,
        [node.id]: { nodeId: node.id, label: node.label, status: "running" },
      }));

      const parentEdges = activeWf.edges.filter((e) => e.to === node.id);
      const upstreamPayload =
        parentEdges.length > 0 ? (outputs.get(parentEdges[0]!.from) ?? lastOutput) : lastOutput;

      const t0 = Date.now();
      try {
        if (node.kind === "Trigger") {
          await new Promise((r) => setTimeout(r, 180));
          outputs.set(node.id, activeWf.sampleInput || "{}");
          lastOutput = outputs.get(node.id)!;
          setResults((prev) => ({
            ...prev,
            [node.id]: {
              nodeId: node.id,
              label: node.label,
              status: "done",
              durationMs: Date.now() - t0,
              output: lastOutput,
            },
          }));
        } else if (node.kind === "AI") {
          const nodeModel = node.model ?? aiConfig.defaultModel ?? DEFAULT_AGENT_MODEL;
          const validationErr = aiConfig.validateBeforeRun(nodeModel);
          if (validationErr) {
            setResults((prev) => ({
              ...prev,
              [node.id]: {
                nodeId: node.id,
                label: node.label,
                status: "error",
                durationMs: Date.now() - t0,
                error: validationErr,
              },
            }));
            toast.error(`${node.label}: ${validationErr}`);
            break;
          }
          const headers = await getAuthHeaders();
          const res = await runWorkflowAiNode({
            data: {
              nodeLabel: node.label,
              nodeType: node.type,
              model: nodeModel,
              prompt: node.prompt ?? "Analyze the upstream payload and respond with JSON.",
              upstreamInput: upstreamPayload,
              organizationId: aiConfig.organizationId,
            },
            headers,
          });
          if ("error" in res) {
            setResults((prev) => ({
              ...prev,
              [node.id]: {
                nodeId: node.id,
                label: node.label,
                status: "error",
                durationMs: Date.now() - t0,
                error: res.error,
              },
            }));
            if (res.errorCode === "CREDITS_EXHAUSTED") {
              triggerCreditsExhaustedPrompt(res.error, nodeModel);
            }
            toast.error(`${node.label}: ${res.error}`);
            break;
          }
          if (findModel(nodeModel)?.tier === "free") {
            recordFreeCreditUsage(nodeModel);
          }
          outputs.set(node.id, res.output);
          lastOutput = res.output;
          setResults((prev) => ({
            ...prev,
            [node.id]: {
              nodeId: node.id,
              label: node.label,
              status: "done",
              durationMs: res.durationMs,
              output: res.output,
            },
          }));
        } else if (node.type === "http_request" && node.endpoint?.startsWith("https://")) {
          const res = await testHttpIntegration({
            data: {
              url: node.endpoint,
              method: "POST",
              headersJson: '{"Content-Type":"application/json"}',
              body: upstreamPayload,
            },
          });
          if ("error" in res) {
            outputs.set(node.id, JSON.stringify({ error: res.error }, null, 2));
            setResults((prev) => ({
              ...prev,
              [node.id]: {
                nodeId: node.id,
                label: node.label,
                status: "error",
                durationMs: Date.now() - t0,
                error: res.error,
              },
            }));
          } else {
            const out = JSON.stringify(
              { status: res.status, body: res.body.slice(0, 600) },
              null,
              2,
            );
            outputs.set(node.id, out);
            lastOutput = out;
            setResults((prev) => ({
              ...prev,
              [node.id]: {
                nodeId: node.id,
                label: node.label,
                status: "done",
                durationMs: res.durationMs,
                output: out,
              },
            }));
          }
        } else if (node.type === "if_else") {
          await new Promise((r) => setTimeout(r, 150));
          const cond = node.condition ?? "true";
          const matched = !upstreamPayload.toLowerCase().includes('"false"');
          const out = JSON.stringify(
            { condition: cond, branch: matched ? "true" : "false" },
            null,
            2,
          );
          outputs.set(node.id, upstreamPayload);
          setResults((prev) => ({
            ...prev,
            [node.id]: {
              nodeId: node.id,
              label: node.label,
              status: "done",
              durationMs: Date.now() - t0,
              output: out,
            },
          }));
        } else {
          await new Promise((r) => setTimeout(r, 160));
          const out = JSON.stringify(
            {
              step: node.label,
              type: node.type,
              delivered: true,
              settings: node.settings,
              receivedPayloadPreview: upstreamPayload.slice(0, 240),
            },
            null,
            2,
          );
          outputs.set(node.id, out);
          lastOutput = out;
          setResults((prev) => ({
            ...prev,
            [node.id]: {
              nodeId: node.id,
              label: node.label,
              status: "done",
              durationMs: Date.now() - t0,
              output: out,
            },
          }));
        }
      } catch (err) {
        setResults((prev) => ({
          ...prev,
          [node.id]: {
            nodeId: node.id,
            label: node.label,
            status: "error",
            durationMs: Date.now() - t0,
            error: err instanceof Error ? err.message : "Step failed",
          },
        }));
        break;
      }
    }

    setRunning(false);
  }

  function downloadN8nJson() {
    if (!activeWf) return;
    const json = exportWorkflowToN8nJson(activeWf);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeWf.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "workflow"}-n8n.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Workflows</h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {workflows.length} {workflows.length === 1 ? "workflow" : "workflows"}
            </p>
          </div>
          <Button size="sm" onClick={createBlankWorkflow} className="whitespace-nowrap shrink-0">
            <Plus className="size-4" /> New
          </Button>
        </div>

        <div className="space-y-1.5">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className={cn(
                "group flex items-start justify-between gap-2 rounded-xl border p-2.5 transition-colors",
                wf.id === activeWf?.id
                  ? "border-primary bg-accent/60"
                  : "border-transparent hover:border-border hover:bg-muted/50",
              )}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedWfId(wf.id);
                  setSelectedNodeId(wf.nodes[0]?.id ?? "");
                  setResults({});
                }}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-sm font-medium">{wf.name}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums">
                  {wf.nodes.length} steps · {wf.status === "active" ? "Active" : "Draft"}
                </p>
              </button>
              <button
                type="button"
                aria-label={`Delete ${wf.name}`}
                onClick={() => deleteWorkflow(wf.id)}
                className="rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-4">
          <p className="text-xs font-semibold text-muted-foreground">Starter Templates</p>
          <div className="mt-2 space-y-1.5">
            {WORKFLOW_STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => loadTemplate(tpl)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-primary"
              >
                <span className="block font-medium">{tpl.name}</span>
                <span className="mt-0.5 block truncate text-muted-foreground">
                  {tpl.triggerType}
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <div className="space-y-6">
        <ProviderConfigNotice aiConfig={aiConfig} />
        <form
          onSubmit={handleAiBuildWorkflow}
          className="rounded-2xl border border-border bg-card p-5 shadow-soft"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-1.5 text-base font-semibold">
                <Sparkles className="size-4 text-primary" /> AI Workflow Auto-Builder
              </h2>
              <p className="text-xs text-muted-foreground">
                Describe any business process and generate an n8n-style workflow graph using your
                configured AI credentials.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_240px]">
            <Textarea
              rows={2}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. When a Telegram order arrives, extract items and Bole address with AI, save to Google Sheets, and reply."
            />
            <div className="grid content-start gap-2">
              <Select
                value={architectModel}
                onValueChange={(v) => setArchitectModel(v as ConnectedModelId)}
              >
                <SelectTrigger aria-label="Workflow generator AI model">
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
                    <Loader2 className="size-4 animate-spin" /> Building Graph…
                  </>
                ) : (
                  <>
                    <Wand2 className="size-4" /> Build Workflow with AI
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {WORKFLOW_IDEAS.map((idea, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAiPrompt(idea)}
                className="rounded-lg border border-border bg-background px-2.5 py-1 text-left text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
              >
                {idea.slice(0, 72)}…
              </button>
            ))}
          </div>
        </form>

        {activeWf ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0 flex-1">
                <Input
                  value={activeWf.name}
                  onChange={(e) => updateActiveWf({ name: e.target.value })}
                  className="h-8 max-w-sm border-transparent px-1.5 text-base font-semibold hover:border-border focus-visible:border-input"
                />
                <p className="px-1.5 text-xs text-muted-foreground">
                  {activeWf.description} · Drag nodes to arrange · Click a node to edit
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeNode ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={connectFromId ? "secondary" : "outline"}
                    onClick={() => setConnectFromId(connectFromId ? null : activeNode.id)}
                    className="whitespace-nowrap shrink-0"
                  >
                    <Link2 className="size-3.5" />
                    {connectFromId ? "Click target node…" : "Connect"}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadN8nJson}
                  className="whitespace-nowrap shrink-0"
                >
                  <Download className="size-3.5" /> Export n8n JSON
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={executeWorkflow}
                  disabled={running}
                  className="whitespace-nowrap shrink-0"
                >
                  {running ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  {running ? "Running…" : "Execute Workflow"}
                </Button>
              </div>
            </div>

            <div className="border-b border-border bg-muted/40 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-muted-foreground">Add step:</span>
                {NODE_PALETTE.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addNode(item)}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium transition-colors hover:border-primary hover:text-primary whitespace-nowrap"
                  >
                    <Plus className="size-3" /> {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="overflow-x-auto bg-grid-dots">
                <div ref={canvasRef} className="relative h-[420px] min-w-[660px] select-none">
                  <svg
                    className="pointer-events-none absolute inset-0 size-full"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    {activeWf.edges.map((edge) => {
                      const a = activeWf.nodes.find((n) => n.id === edge.from);
                      const b = activeWf.nodes.find((n) => n.id === edge.to);
                      if (!a || !b) return null;
                      const mid = (a.x + b.x) / 2;
                      const activeEdge = results[a.id]?.status === "done";
                      return (
                        <path
                          key={edge.id}
                          d={`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`}
                          fill="none"
                          vectorEffect="non-scaling-stroke"
                          strokeWidth={2}
                          className={cn(
                            "transition-colors duration-200",
                            activeEdge ? "stroke-primary" : "stroke-border",
                          )}
                        />
                      );
                    })}
                  </svg>

                  {activeWf.nodes.map((node) => {
                    const runState = results[node.id]?.status ?? "idle";
                    const selected = activeNode?.id === node.id;
                    return (
                      <div
                        key={node.id}
                        style={{ left: `${node.x}%`, top: `${node.y}%` }}
                        onPointerDown={(e) => startDrag(node.id, e.clientX, e.clientY)}
                        onClick={() => handleNodeClick(node.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") handleNodeClick(node.id);
                        }}
                        className={cn(
                          "absolute flex w-44 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center gap-2.5 rounded-xl border bg-card p-2.5 text-left shadow-soft active:cursor-grabbing",
                          selected ? "border-primary ring-2 ring-primary/25" : "border-border",
                          connectFromId === node.id ? "ring-2 ring-brand-violet" : "",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                            runState === "done"
                              ? "bg-success/15 text-success"
                              : runState === "error"
                                ? "bg-destructive/15 text-destructive"
                                : "bg-accent text-primary",
                          )}
                        >
                          {runState === "running" ? (
                            <Loader2 className="animate-spin" />
                          ) : runState === "done" ? (
                            <Check />
                          ) : runState === "error" ? (
                            <X />
                          ) : (
                            nodeIcon(node.type)
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold">{node.label}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {node.kind}
                            {node.model ? ` · ${modelLabel(node.model).split(" · ")[0]}` : ""}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <aside className="flex flex-col border-t border-border xl:border-t-0 xl:border-l">
                <div className="flex border-b border-border p-1.5">
                  {(
                    [
                      ["node", "Step Settings"],
                      ["run", "Run & Payload"],
                      ["n8n", "n8n JSON"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setInspectorTab(id)}
                      className={cn(
                        "flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                        inspectorTab === id
                          ? "bg-accent text-accent-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {inspectorTab === "node" && activeNode ? (
                  <div className="space-y-4 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="eyebrow text-muted-foreground">{activeNode.kind}</p>
                        <h3 className="text-sm font-semibold">{activeNode.label}</h3>
                      </div>
                      {activeWf.nodes.length > 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => removeNode(activeNode.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" /> Remove
                        </Button>
                      ) : null}
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="node-label">Step label</Label>
                      <Input
                        id="node-label"
                        value={activeNode.label}
                        onChange={(e) => updateNode(activeNode.id, { label: e.target.value })}
                      />
                    </div>

                    {activeNode.kind === "AI" ? (
                      <>
                        <div className="grid gap-1.5">
                          <Label htmlFor="node-model">AI Model</Label>
                          <Select
                            value={activeNode.model ?? DEFAULT_AGENT_MODEL}
                            onValueChange={(v) =>
                              updateNode(activeNode.id, { model: v as ConnectedModelId })
                            }
                          >
                            <SelectTrigger id="node-model">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <ModelSelectItems
                                configuredProviders={
                                  aiConfig.isWorkspaceScoped
                                    ? aiConfig.configuredProviders
                                    : undefined
                                }
                                dynamicModelsByProvider={aiConfig.dynamicModelsByProvider}
                              />
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="node-prompt">AI step prompt</Label>
                          <Textarea
                            id="node-prompt"
                            rows={4}
                            value={activeNode.prompt ?? ""}
                            onChange={(e) => updateNode(activeNode.id, { prompt: e.target.value })}
                          />
                        </div>
                      </>
                    ) : null}

                    {activeNode.type === "if_else" ? (
                      <div className="grid gap-1.5">
                        <Label htmlFor="node-cond">Condition</Label>
                        <Input
                          id="node-cond"
                          value={activeNode.condition ?? ""}
                          onChange={(e) => updateNode(activeNode.id, { condition: e.target.value })}
                        />
                      </div>
                    ) : null}

                    {activeNode.type === "http_request" ? (
                      <div className="grid gap-1.5">
                        <Label htmlFor="node-endpoint">HTTPS endpoint</Label>
                        <Input
                          id="node-endpoint"
                          value={activeNode.endpoint ?? ""}
                          onChange={(e) => updateNode(activeNode.id, { endpoint: e.target.value })}
                        />
                      </div>
                    ) : null}

                    {Object.entries(activeNode.settings).length > 0 ? (
                      <div className="space-y-2 border-t border-border pt-3">
                        <p className="text-xs font-medium text-muted-foreground">Parameters</p>
                        {Object.entries(activeNode.settings).map(([k, v]) => (
                          <div key={k} className="grid gap-1">
                            <Label className="text-xs text-muted-foreground">{k}</Label>
                            <Input
                              value={v}
                              onChange={(e) =>
                                updateNode(activeNode.id, {
                                  settings: { ...activeNode.settings, [k]: e.target.value },
                                })
                              }
                            />
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {activeWf.edges.some(
                      (e) => e.from === activeNode.id || e.to === activeNode.id,
                    ) ? (
                      <div className="space-y-1.5 border-t border-border pt-3">
                        <p className="text-xs font-medium text-muted-foreground">Connections</p>
                        {activeWf.edges
                          .filter((e) => e.from === activeNode.id || e.to === activeNode.id)
                          .map((edge) => {
                            const fromName =
                              activeWf.nodes.find((n) => n.id === edge.from)?.label ?? edge.from;
                            const toName =
                              activeWf.nodes.find((n) => n.id === edge.to)?.label ?? edge.to;
                            return (
                              <div
                                key={edge.id}
                                className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                              >
                                <span className="truncate">
                                  {fromName} → {toName}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeEdge(edge.id)}
                                  className="text-muted-foreground hover:text-destructive"
                                  aria-label="Remove connection"
                                >
                                  <X className="size-3.5" />
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    ) : null}
                  </div>
                ) : inspectorTab === "run" ? (
                  <div className="space-y-4 p-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="wf-sample-input">Trigger Input JSON</Label>
                      <Textarea
                        id="wf-sample-input"
                        rows={4}
                        className="font-mono text-xs"
                        value={activeWf.sampleInput}
                        onChange={(e) => updateActiveWf({ sampleInput: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2 border-t border-border pt-3">
                      <p className="text-xs font-semibold text-muted-foreground">
                        Execution Output
                      </p>
                      {Object.values(results).length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Click Execute Workflow to run each step with real AI node evaluation.
                        </p>
                      ) : (
                        Object.values(results).map((res) => (
                          <div
                            key={res.nodeId}
                            className="rounded-lg border border-border bg-background p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 font-medium">
                              <span className="truncate">{res.label}</span>
                              <span className="font-mono tabular-nums text-muted-foreground">
                                {res.status}
                                {res.durationMs !== undefined ? ` · ${res.durationMs}ms` : ""}
                              </span>
                            </div>
                            {res.output ? (
                              <pre className="mt-1.5 max-h-32 overflow-auto font-mono text-[11px] text-muted-foreground whitespace-pre-wrap">
                                {res.output}
                              </pre>
                            ) : null}
                            {res.error ? (
                              <p className="mt-1 text-destructive">{res.error}</p>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4">
                    <p className="mb-2 text-xs text-muted-foreground">
                      Standard n8n-compatible workflow export.
                    </p>
                    <pre className="max-h-[340px] overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-[11px]">
                      {exportWorkflowToN8nJson(activeWf)}
                    </pre>
                  </div>
                )}
              </aside>
            </div>
          </div>
        ) : null}
      </div>
      {showCreditPrompt ? <CreditsPrompt showBanner={false} /> : null}
    </div>
  );
}
