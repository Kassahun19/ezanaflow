// Product facts shared by the public pages, taken from the product brief.
export const INTEGRATIONS = [
  { name: "Telegram", group: "Messaging", detail: "Receive messages with a bot and reply automatically." },
  { name: "WhatsApp Business", group: "Messaging", detail: "Answer customers on the channel they already use." },
  { name: "Gmail", group: "Messaging", detail: "Send and read email as a step in any workflow." },
  { name: "Google Sheets", group: "Data", detail: "Add rows, look up values and keep sheets up to date." },
  { name: "MySQL", group: "Data", detail: "Query and update your own MySQL database." },
  { name: "PostgreSQL", group: "Data", detail: "Query and update your own PostgreSQL database." },
  { name: "HTTP API", group: "Developer", detail: "Call any service that has a web address." },
  { name: "Webhooks", group: "Developer", detail: "Start a workflow when another system sends an event." },
  { name: "Google Gemini", group: "AI models", detail: "Use Gemini models inside agents and AI steps." },
  { name: "OpenAI", group: "AI models", detail: "Use OpenAI models inside agents and AI steps." },
  { name: "Anthropic Claude", group: "AI models", detail: "Use Claude models inside agents and AI steps." },
] as const;

export const NODE_CATEGORIES = [
  { name: "Triggers", nodes: ["Manual", "Webhook", "Schedule", "Telegram", "API"] },
  { name: "AI", nodes: ["AI Agent", "LLM", "Prompt", "Text Classifier", "Summarizer", "Embeddings", "Tool Calling"] },
  { name: "Logic", nodes: ["If/Else", "Switch", "Merge", "Loop", "Filter", "Wait", "Error Handler"] },
  { name: "Data", nodes: ["Set Variable", "Transform Data", "JSON Parser", "Text Formatter", "Data Mapper"] },
  { name: "Communication", nodes: ["Telegram Message", "Gmail", "WhatsApp Business"] },
  { name: "Integration", nodes: ["HTTP Request", "REST API", "MySQL", "PostgreSQL", "Google Sheets"] },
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
    title: "Answers from course material",
    body: "Schools upload handbooks and notes so students can ask questions and get sourced answers.",
  },
  {
    title: "Scheduled reports",
    body: "Pull numbers from your database each morning and send a short summary to the team.",
  },
] as const;

export const FAQS = [
  {
    q: "Do I need to know how to code?",
    a: "No. You build by placing steps on a canvas and connecting them. Developers can add JavaScript and custom API steps when they want more control.",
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
    a: "Agents are designed to work with Google Gemini, OpenAI and Anthropic Claude, so you can pick the model that fits each job.",
  },
  {
    q: "Is my organization's data kept separate?",
    a: "Yes. Each organization has its own workspace, and members only see what belongs to the workspaces they are part of.",
  },
] as const;
