// Product facts shared by the public pages.
export const INTEGRATIONS = [
  {
    name: "Telegram",
    group: "Messaging",
    detail: "Receive messages with a bot and reply automatically.",
  },
  {
    name: "WhatsApp Business",
    group: "Messaging",
    detail: "Answer customers on the channel they already use.",
  },
  { name: "Gmail", group: "Messaging", detail: "Send and read email as a step in any workflow." },
  {
    name: "Google Sheets",
    group: "Data",
    detail: "Add rows, look up values and keep sheets up to date.",
  },
  { name: "MySQL", group: "Data", detail: "Query and update your own MySQL database." },
  { name: "PostgreSQL", group: "Data", detail: "Query and update your own PostgreSQL database." },
  {
    name: "Chapa",
    group: "Data",
    detail: "Initialize Ethiopian Birr payments and verify checkout status.",
  },
  { name: "HTTP API", group: "Developer", detail: "Call any service that has a web address." },
  {
    name: "Webhooks",
    group: "Developer",
    detail: "Start a workflow when another system sends an event.",
  },
  {
    name: "Google Gemini (Free)",
    group: "AI models",
    detail: "Use Free Gemini API Key models: Gemini 4 Hydrogen and Gemini 3.1 Flash Lite.",
  },
  {
    name: "OpenAI ChatGPT",
    group: "AI models",
    detail: "Use GPT-4o mini and GPT-4.1 inside agents, workflows, and auto-builders.",
  },
] as const;

export const NODE_CATEGORIES = [
  { name: "Triggers", nodes: ["Manual", "Webhook", "Schedule", "Telegram", "API"] },
  {
    name: "AI",
    nodes: [
      "AI Agent",
      "LLM",
      "Prompt",
      "Text Classifier",
      "Summarizer",
      "Embeddings",
      "Tool Calling",
    ],
  },
  {
    name: "Logic",
    nodes: ["If/Else", "Switch", "Merge", "Loop", "Filter", "Wait", "Error Handler"],
  },
  {
    name: "Data",
    nodes: ["Set Variable", "Transform Data", "JSON Parser", "Text Formatter", "Data Mapper"],
  },
  { name: "Communication", nodes: ["Telegram Message", "Gmail", "WhatsApp Business"] },
  {
    name: "Integration",
    nodes: ["HTTP Request", "REST API", "MySQL", "PostgreSQL", "Google Sheets"],
  },
  { name: "Storage", nodes: ["Upload File", "Retrieve Document", "Search Knowledge Base"] },
  { name: "Developer", nodes: ["JavaScript Code", "Custom API", "Webhook Response"] },
] as const;

export const USE_CASES = [
  {
    title: "Customer support on Telegram",
    body: "An agent answers common questions from your own documents and hands the hard ones to a person.",
  },
  {
    title: "Orders into a spreadsheet",
    body: "Every order message is read, sorted and written to Google Sheets without retyping.",
  },
  {
    title: "Office Intelligence for Gmail & Sheets",
    body: "Summarize memos, extract action items, and draft polite replies across Google Workspace.",
  },
  {
    title: "Scheduled reports",
    body: "Pull numbers from your database each morning and send a short summary to the team.",
  },
] as const;

export const FAQS = [
  {
    q: "Do I need to know how to code?",
    a: "No. You can describe what you want in plain language and let AI generate the agent, workflow, or integration—or customize steps visually on the canvas.",
  },
  {
    q: "Are prices really in Birr?",
    a: "Yes. Every plan is priced in Ethiopian Birr per month, and the Free plan costs nothing.",
  },
  {
    q: "How will I pay for a paid plan?",
    a: "We are setting up local payment options. Until they are ready, every new workspace starts on the Free plan.",
  },
  {
    q: "Which AI models can my agents use?",
    a: "Agents and workflows support Free Google Gemini models (Gemini 4 Hydrogen and Gemini 3.1 Flash Lite) and OpenAI ChatGPT (GPT-4o mini and GPT-4.1).",
  },
  {
    q: "Is my organization's data kept separate?",
    a: "Yes. Each organization has its own workspace, and members only see what belongs to the workspaces they are part of.",
  },
] as const;
