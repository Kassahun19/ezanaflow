import type { ConnectedModelId } from "./agent-models";

export type StudioAgent = {
  id: string;
  name: string;
  description: string;
  instructions: string;
  greeting: string;
  model: ConnectedModelId;
  status: "draft" | "active";
  tools: string[];
  knowledge: string;
  guardrails: string;
  samplePrompts: string[];
  updatedAt: string;
  remoteId?: string;
};

export type AgentMessageItem = {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  createdAt: string;
};

export type WorkflowNodeKind =
  | "Trigger"
  | "AI"
  | "Logic"
  | "Communication"
  | "Integration"
  | "Data";

export type WorkflowNodeType =
  | "manual_trigger"
  | "webhook_trigger"
  | "schedule_trigger"
  | "telegram_trigger"
  | "ai_agent"
  | "llm_prompt"
  | "text_classifier"
  | "summarizer"
  | "if_else"
  | "data_mapper"
  | "telegram_send"
  | "gmail_send"
  | "whatsapp_send"
  | "google_sheets"
  | "http_request"
  | "postgres_query"
  | "js_code"
  | "webhook_response";

export type WorkflowNode = {
  id: string;
  type: WorkflowNodeType;
  kind: WorkflowNodeKind;
  label: string;
  x: number; // percentage 10..90 on canvas
  y: number; // percentage 15..85 on canvas
  model?: ConnectedModelId;
  prompt?: string;
  condition?: string;
  endpoint?: string;
  settings: Record<string, string>;
};

export type WorkflowEdge = {
  id: string;
  from: string;
  to: string;
  label?: string;
};

export type StudioWorkflow = {
  id: string;
  name: string;
  description: string;
  status: "draft" | "active";
  triggerType: string;
  sampleInput: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  updatedAt: string;
};

export type NodeExecutionResult = {
  nodeId: string;
  label: string;
  status: "idle" | "running" | "done" | "skipped" | "error";
  durationMs?: number;
  output?: string;
  error?: string;
};

export type IntegrationCategory = "Messaging" | "Workspace" | "AI Models" | "Data & Payments" | "Developer";

export type StudioIntegration = {
  id: string;
  name: string;
  service: string;
  category: IntegrationCategory;
  authType: "Bearer Token" | "API Key" | "OAuth 2.0" | "Webhook Secret" | "None";
  method: "GET" | "POST" | "PUT" | "PATCH";
  endpointTemplate: string;
  headersJson: string;
  payloadTemplate: string;
  description: string;
  connected: boolean;
  lastTestStatus?: number;
  lastTestOutput?: string;
  updatedAt: string;
};
