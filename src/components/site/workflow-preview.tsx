import { Bot, Check, GitBranch, Loader2, MessageCircle, Play, Send, Table2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NodeId = "trigger" | "agent" | "branch" | "reply" | "sheet";
type Status = "idle" | "running" | "done";

type PreviewNode = {
  id: NodeId;
  label: string;
  kind: string;
  icon: ReactNode;
  x: number;
  y: number;
  settings: readonly (readonly [string, string])[];
  output: string;
};

const NODES: readonly PreviewNode[] = [
  {
    id: "trigger",
    label: "Telegram Trigger",
    kind: "Trigger",
    icon: <MessageCircle />,
    x: 12,
    y: 50,
    settings: [
      ["Bot", "@shop_helper_bot"],
      ["Starts on", "New message"],
    ],
    output: '{ "text": "Do you deliver to Bole today?" }',
  },
  {
    id: "agent",
    label: "AI Agent",
    kind: "AI",
    icon: <Bot />,
    x: 37,
    y: 50,
    settings: [
      ["Instructions", "Answer delivery questions politely"],
      ["Knowledge", "Delivery policy"],
    ],
    output: '{ "topic": "delivery", "reply": "Yes, we deliver to Bole before 6 pm." }',
  },
  {
    id: "branch",
    label: "If / Else",
    kind: "Logic",
    icon: <GitBranch />,
    x: 62,
    y: 50,
    settings: [
      ["Condition", 'topic is "delivery"'],
      ["Otherwise", "Log for follow-up"],
    ],
    output: '{ "branch": "true" }',
  },
  {
    id: "reply",
    label: "Telegram Message",
    kind: "Communication",
    icon: <Send />,
    x: 87,
    y: 24,
    settings: [
      ["Send to", "The person who asked"],
      ["Text", "The agent's reply"],
    ],
    output: '{ "sent": true }',
  },
  {
    id: "sheet",
    label: "Google Sheets",
    kind: "Integration",
    icon: <Table2 />,
    x: 87,
    y: 76,
    settings: [
      ["Sheet", "Follow-ups"],
      ["Action", "Add a row"],
    ],
    output: "This branch did not run for this message.",
  },
];

const EDGES: readonly (readonly [NodeId, NodeId])[] = [
  ["trigger", "agent"],
  ["agent", "branch"],
  ["branch", "reply"],
  ["branch", "sheet"],
];

const RUN_ORDER: readonly NodeId[] = ["trigger", "agent", "branch", "reply"];
const STEP_MS = 700;
const IDLE: Record<NodeId, Status> = {
  trigger: "idle",
  agent: "idle",
  branch: "idle",
  reply: "idle",
  sheet: "idle",
};

function nodeById(id: NodeId): PreviewNode {
  return NODES.find((n) => n.id === id) ?? NODES[0]!;
}

export function WorkflowPreview() {
  const [selected, setSelected] = useState<NodeId>("agent");
  const [status, setStatus] = useState<Record<NodeId, Status>>(IDLE);
  const [running, setRunning] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function run() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStatus(IDLE);
    setRunning(true);
    RUN_ORDER.forEach((id, i) => {
      timers.current.push(
        setTimeout(() => {
          setSelected(id);
          setStatus((s) => ({ ...s, [id]: "running" }));
        }, i * STEP_MS),
        setTimeout(() => setStatus((s) => ({ ...s, [id]: "done" })), (i + 1) * STEP_MS - 100),
      );
    });
    timers.current.push(setTimeout(() => setRunning(false), RUN_ORDER.length * STEP_MS));
  }

  const active = nodeById(selected);
  const finished = status.reply === "done";

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-elevated">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">Shop support bot</p>
          <p className="text-xs text-muted-foreground">Interactive preview with sample data</p>
        </div>
        <Button size="sm" onClick={run} disabled={running}>
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {running ? "Running" : "Run test"}
        </Button>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="overflow-x-auto bg-grid-dots">
          <div className="relative h-80 min-w-[640px]">
            <svg
              className="absolute inset-0 size-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {EDGES.map(([from, to]) => {
                const a = nodeById(from);
                const b = nodeById(to);
                const mid = (a.x + b.x) / 2;
                const live = status[from] === "done" && status[to] !== "idle";
                return (
                  <path
                    key={`${from}-${to}`}
                    d={`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`}
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={2}
                    className={cn(
                      "transition-colors duration-300",
                      live ? "stroke-primary" : "stroke-border",
                    )}
                  />
                );
              })}
            </svg>
            {NODES.map((node) => {
              const state = status[node.id];
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelected(node.id)}
                  aria-pressed={selected === node.id}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={cn(
                    "absolute flex w-36 -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-xl border bg-card p-2.5 text-left shadow-soft transition-all duration-200 hover:-translate-y-[55%] focus-visible:outline-2 focus-visible:outline-ring",
                    selected === node.id ? "border-primary ring-3 ring-primary/20" : "border-border",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                      state === "done"
                        ? "bg-success/15 text-success"
                        : "bg-accent text-primary",
                    )}
                  >
                    {state === "running" ? (
                      <Loader2 className="animate-spin" />
                    ) : state === "done" ? (
                      <Check />
                    ) : (
                      node.icon
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">{node.label}</span>
                    <span className="eyebrow block text-[0.6rem] text-muted-foreground">
                      {node.kind}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <aside
          aria-label="Step settings"
          className="border-t border-border p-4 lg:border-t-0 lg:border-l"
        >
          <p className="eyebrow text-muted-foreground">{active.kind}</p>
          <h3 className="mt-1 text-base font-semibold">{active.label}</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {active.settings.map(([name, value]) => (
              <div key={name}>
                <dt className="text-xs text-muted-foreground">{name}</dt>
                <dd className="mt-0.5 rounded-md border border-border bg-background px-2.5 py-1.5">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">Output</p>
          <p
            aria-live="polite"
            className="mt-1 rounded-md bg-muted px-2.5 py-2 font-mono text-xs break-words"
          >
            {status[active.id] === "done" || (finished && active.id === "sheet")
              ? active.output
              : "Run the test to see what this step produces."}
          </p>
        </aside>
      </div>
    </div>
  );
}
