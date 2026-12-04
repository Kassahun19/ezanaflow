import type { StudioAgent, StudioIntegration, StudioWorkflow } from "./studio-types";

export const AGENT_STARTER_TEMPLATES: readonly Omit<StudioAgent, "id" | "updatedAt">[] = [
  {
    name: "Addis Shop Support Agent",
    description:
      "Answers product, delivery, and Chapa/Telebirr payment questions in English and Amharic.",
    instructions:
      "You are the friendly customer support assistant for an online shop in Addis Ababa. Answer questions about Bole, Kazanchis, and Piassa same-day delivery, cash-on-delivery, Telebirr, and Chapa checkout. Keep replies concise, polite, and accurate. If an order ID is missing, ask for it before promising status.",
    greeting:
      "Selam! Welcome to our store. Ask me about delivery zones, Telebirr/Chapa checkout, or your order.",
    model: "google/gemini-4-hydrogen",
    status: "active",
    tools: ["Telegram Bot", "Google Sheets", "Chapa Payment Status", "Knowledge Base Search"],
    knowledge:
      "Delivery hours: 9:00 AM - 7:00 PM EAT.\nBole & Kazanchis delivery: 150 ETB (same day).\nOther Addis sub-cities: 250 ETB (next day).\nReturns accepted within 48 hours if unopened.",
    guardrails:
      "Never fabricate order tracking numbers or discounts. Escalate refund requests above 5,000 ETB to a human manager.",
    samplePrompts: [
      "Do you deliver to Bole today and how much is shipping?",
      "Can I pay with Telebirr or Chapa?",
      "What is your return policy?",
    ],
  },
  {
    name: "Office Intelligence Assistant",
    description:
      "Denbegnaye-style office assistant that drafts emails, summarizes memos, and organizes Google Workspace tasks.",
    instructions:
      "You are an executive Office Intelligence agent. Help teams draft professional emails in English or Amharic, extract action items from meeting notes, prepare Google Sheets tracker rows, and summarize long policy PDFs into crisp bullet points.",
    greeting:
      "Hello! Paste a memo, email thread, or meeting transcript and tell me how you want it structured.",
    model: "google/gemini-3.1-flash-lite",
    status: "active",
    tools: ["Gmail", "Google Sheets", "Google Calendar", "Google Drive"],
    knowledge:
      "Standard workweek: Monday-Friday 8:30 AM - 5:30 PM EAT.\nAlways output structured action tables with Owner, Task, and Due Date when summarizing meetings.",
    guardrails:
      "Never send an external email without showing the draft subject and recipient summary first.",
    samplePrompts: [
      "Turn these meeting notes into a 3-column action plan for Google Sheets.",
      "Draft a polite follow-up email to a supplier in Addis Ababa.",
      "Summarize the top 3 risks from our Q4 operations update.",
    ],
  },
  {
    name: "Lead Qualifier & CRM Router",
    description:
      "Scores inbound inquiries, extracts company/budget details, and routes hot leads to Sales.",
    instructions:
      "You qualify inbound B2B leads from web forms and WhatsApp. Extract the person's name, organization, team size, automation goal, and urgency. Recommend Starter, Pro, or Business ETB plans accurately.",
    greeting: "Hi! Tell me a bit about your business and what workflow you want to automate.",
    model: "openai/gpt-4.1",
    status: "draft",
    tools: ["WhatsApp Business", "Google Sheets", "HTTP Request"],
    knowledge:
      "Plans: Free (ETB 0), Starter (ETB 200/mo), Pro (ETB 500/mo), Business (ETB 1,500/mo), Enterprise (Custom).",
    guardrails:
      "Do not promise custom Enterprise SLAs or discounts without Sales Team confirmation.",
    samplePrompts: [
      "We are a 12-person logistics company wanting automated Telegram updates.",
      "Which plan fits 8 active agents and 4,000 runs a month?",
      "Summarize this lead as JSON for our CRM.",
    ],
  },
];

export const WORKFLOW_STARTER_TEMPLATES: readonly Omit<StudioWorkflow, "id" | "updatedAt">[] = [
  {
    name: "Telegram Support & Sheet Logger",
    description:
      "Receives customer Telegram messages, routes via AI Agent, replies, and logs escalations to Google Sheets.",
    status: "active",
    triggerType: "Telegram Bot",
    sampleInput: JSON.stringify(
      {
        from: "@abebe_k",
        chatId: "8492014",
        message: "Do you deliver to Bole today and accept Telebirr?",
      },
      null,
      2,
    ),
    nodes: [
      {
        id: "n1",
        type: "telegram_trigger",
        kind: "Trigger",
        label: "Telegram Trigger",
        x: 13,
        y: 50,
        settings: { Bot: "@ezana_shop_bot", Event: "On new message" },
      },
      {
        id: "n2",
        type: "ai_agent",
        kind: "AI",
        label: "AI Support Agent",
        x: 37,
        y: 50,
        model: "google/gemini-4-hydrogen",
        prompt:
          'Classify the message intent ("delivery", "payment", or "escalation") and write a helpful customer reply. Return JSON with { intent, reply, needsHuman }.',
        settings: { Model: "Gemini 4 Hydrogen", Output: "JSON { intent, reply, needsHuman }" },
      },
      {
        id: "n3",
        type: "if_else",
        kind: "Logic",
        label: "Needs Human?",
        x: 62,
        y: 50,
        condition: "needsHuman == true",
        settings: { Condition: "needsHuman == true", Fallback: "Auto-reply" },
      },
      {
        id: "n4",
        type: "telegram_send",
        kind: "Communication",
        label: "Reply on Telegram",
        x: 86,
        y: 26,
        settings: { Chat: "{{n1.chatId}}", Text: "{{n2.reply}}" },
      },
      {
        id: "n5",
        type: "google_sheets",
        kind: "Integration",
        label: "Log to Google Sheets",
        x: 86,
        y: 74,
        settings: { Spreadsheet: "Customer Inquiries", Action: "Append Row" },
      },
    ],
    edges: [
      { id: "e1", from: "n1", to: "n2" },
      { id: "e2", from: "n2", to: "n3" },
      { id: "e3", from: "n3", to: "n4", label: "auto" },
      { id: "e4", from: "n3", to: "n5", label: "log" },
    ],
  },
  {
    name: "Office Gmail Triage & Summary",
    description:
      "Reads incoming emails, classifies urgency with AI, drafts replies, and posts daily digest.",
    status: "draft",
    triggerType: "Webhook",
    sampleInput: JSON.stringify(
      {
        sender: "procurement@habesha-retail.et",
        subject: "Urgent: Q1 Invoice #408 discrepancy",
        body: "Hi team, please verify the VAT total on Invoice #408 before Friday 4 PM.",
      },
      null,
      2,
    ),
    nodes: [
      {
        id: "n1",
        type: "webhook_trigger",
        kind: "Trigger",
        label: "Inbound Email Hook",
        x: 14,
        y: 50,
        settings: { Source: "Gmail Push", Path: "/hooks/gmail-inbound" },
      },
      {
        id: "n2",
        type: "text_classifier",
        kind: "AI",
        label: "Urgency Classifier",
        x: 40,
        y: 50,
        model: "google/gemini-4-hydrogen",
        prompt:
          'Classify the email into category ("billing", "support", "partnership") and urgency ("high", "normal"), plus draft a concise reply. Return JSON { category, urgency, draftReply }.',
        settings: { Model: "Gemini 4 Hydrogen", Categories: "billing, support, partnership" },
      },
      {
        id: "n3",
        type: "gmail_send",
        kind: "Communication",
        label: "Create Gmail Draft",
        x: 68,
        y: 28,
        settings: { To: "{{n1.sender}}", Subject: "Re: {{n1.subject}}" },
      },
      {
        id: "n4",
        type: "telegram_send",
        kind: "Communication",
        label: "Alert Finance Team",
        x: 68,
        y: 72,
        settings: { Channel: "#finance-alerts", Message: "{{n2.urgency}} · {{n1.subject}}" },
      },
    ],
    edges: [
      { id: "e1", from: "n1", to: "n2" },
      { id: "e2", from: "n2", to: "n3" },
      { id: "e3", from: "n2", to: "n4" },
    ],
  },
];

export const INTEGRATION_STARTER_TEMPLATES: readonly Omit<StudioIntegration, "id" | "updatedAt">[] =
  [
    {
      name: "HTTP JSON Echo Test",
      service: "HTTP API",
      category: "Developer",
      authType: "None",
      method: "POST",
      endpointTemplate: "https://httpbin.org/post",
      headersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      payloadTemplate: JSON.stringify(
        {
          source: "EzanaFlow",
          workspace: "Demo Business",
          event: "order.created",
          amountEtb: 1250,
        },
        null,
        2,
      ),
      description: "Live HTTP POST test connector to verify webhook payloads and response parsing.",
      connected: true,
    },
    {
      name: "Telegram Bot Send Message",
      service: "Telegram",
      category: "Messaging",
      authType: "Bearer Token",
      method: "POST",
      endpointTemplate: "https://api.telegram.org/bot{{TELEGRAM_BOT_TOKEN}}/sendMessage",
      headersJson: JSON.stringify({ "Content-Type": "application/json" }, null, 2),
      payloadTemplate: JSON.stringify(
        {
          chat_id: "{{CHAT_ID}}",
          text: "Selam from EzanaFlow! Your request has been processed.",
          parse_mode: "Markdown",
        },
        null,
        2,
      ),
      description: "Send automated customer replies and team alerts via your Telegram bot.",
      connected: false,
    },
    {
      name: "Google Sheets Append Row",
      service: "Google Sheets",
      category: "Workspace",
      authType: "OAuth 2.0",
      method: "POST",
      endpointTemplate:
        "https://sheets.googleapis.com/v4/spreadsheets/{{SPREADSHEET_ID}}/values/Sheet1!A1:append?valueInputOption=USER_ENTERED",
      headersJson: JSON.stringify(
        {
          "Content-Type": "application/json",
          Authorization: "Bearer {{GOOGLE_ACCESS_TOKEN}}",
        },
        null,
        2,
      ),
      payloadTemplate: JSON.stringify(
        {
          values: [["2026-12-04", "Abebe Kebede", "Bole Delivery", "1250 ETB"]],
        },
        null,
        2,
      ),
      description:
        "Append AI-extracted orders, leads, or daily reports directly into Google Sheets.",
      connected: false,
    },
    {
      name: "Chapa Checkout Initialize",
      service: "Chapa",
      category: "Data & Payments",
      authType: "Bearer Token",
      method: "POST",
      endpointTemplate: "https://api.chapa.co/v1/transaction/initialize",
      headersJson: JSON.stringify(
        {
          "Content-Type": "application/json",
          Authorization: "Bearer {{CHAPA_SECRET_KEY}}",
        },
        null,
        2,
      ),
      payloadTemplate: JSON.stringify(
        {
          amount: "500",
          currency: "ETB",
          email: "customer@example.com",
          first_name: "Abebe",
          last_name: "Kebede",
          tx_ref: "ezana-tx-1001",
        },
        null,
        2,
      ),
      description: "Generate Ethiopian Birr payment links inside sales and billing automations.",
      connected: false,
    },
  ];
