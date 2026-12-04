export type CredentialCategory = "ai_provider" | "integration";

export type AiProviderSlug = "gemini" | "openai" | "anthropic" | "groq" | "openrouter";

export type IntegrationProviderSlug =
  | "telegram"
  | "google_sheets"
  | "google_services"
  | "smtp"
  | "webhooks"
  | "slack"
  | "discord"
  | "whatsapp";

export type CredentialProviderSlug = AiProviderSlug | IntegrationProviderSlug;

export type ConnectionStatus =
  "connected" | "not_configured" | "connection_failed" | "testing" | "expired";

export type CredentialFieldDef = {
  key: string;
  label: string;
  type: "secret" | "text" | "number" | "select" | "textarea";
  required?: boolean;
  placeholder?: string;
  helperText?: string;
  options?: readonly { value: string; label: string }[];
  defaultValue?: string;
  secret?: boolean;
};

export type ProviderDefinition = {
  slug: CredentialProviderSlug;
  category: CredentialCategory;
  name: string;
  description: string;
  docsHint: string;
  supportsOAuth?: boolean;
  defaultModel?: string;
  curatedModels?: readonly { id: string; label: string; tier?: "free" | "paid" }[];
  fields: readonly CredentialFieldDef[];
  planned?: boolean;
};

export const AI_PROVIDER_DEFINITIONS: readonly ProviderDefinition[] = [
  {
    slug: "gemini",
    category: "ai_provider",
    name: "Google Gemini",
    description:
      "Free and high-speed Google Gemini models for AI agents, workflows, and JSON extraction.",
    docsHint: "Key prefix usually starts with AIzaSy…",
    defaultModel: "gemini-4-hydrogen",
    curatedModels: [
      { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Free Tier)", tier: "free" },
      { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite (Free Tier)", tier: "free" },
    ],
    fields: [
      {
        key: "apiKey",
        label: "Gemini API Key",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "AIzaSy...",
        helperText: "Encrypted with AES-256-GCM before database storage.",
      },
    ],
  },
  {
    slug: "openai",
    category: "ai_provider",
    name: "OpenAI",
    description:
      "GPT-4o mini, GPT-4.1, and GPT-4o models for structured tool calling and workflows.",
    docsHint: "Key starts with sk-…",
    defaultModel: "gpt-4o-mini",
    curatedModels: [
      { id: "gpt-4o-mini", label: "GPT-4o mini", tier: "paid" },
      { id: "gpt-4.1", label: "GPT-4.1", tier: "paid" },
      { id: "gpt-4o", label: "GPT-4o", tier: "paid" },
    ],
    fields: [
      {
        key: "apiKey",
        label: "OpenAI API Key",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "sk-proj-...",
      },
    ],
  },
  {
    slug: "anthropic",
    category: "ai_provider",
    name: "Anthropic Claude",
    description:
      "Claude Sonnet and Haiku models for complex reasoning, policy drafting, and analysis.",
    docsHint: "Key starts with sk-ant-…",
    defaultModel: "claude-sonnet-4-20250514",
    curatedModels: [
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4", tier: "paid" },
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku", tier: "paid" },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet", tier: "paid" },
    ],
    fields: [
      {
        key: "apiKey",
        label: "Anthropic API Key",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "sk-ant-...",
      },
    ],
  },
  {
    slug: "groq",
    category: "ai_provider",
    name: "Groq",
    description:
      "Ultra-fast inference for Llama 3.3 and Mixtral models in high-throughput automations.",
    docsHint: "Key starts with gsk_…",
    defaultModel: "llama-3.3-70b-versatile",
    curatedModels: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile", tier: "free" },
      { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant", tier: "free" },
      { id: "mixtral-8x7b-32768", label: "Mixtral 8x7B", tier: "free" },
    ],
    fields: [
      {
        key: "apiKey",
        label: "Groq API Key",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "gsk_...",
      },
    ],
  },
  {
    slug: "openrouter",
    category: "ai_provider",
    name: "OpenRouter",
    description:
      "Unified gateway to route across DeepSeek, Gemini, Claude, and open-weight models.",
    docsHint: "Key starts with sk-or-…",
    defaultModel: "openai/gpt-4o-mini",
    curatedModels: [
      { id: "openai/gpt-4o-mini", label: "OpenAI GPT-4o mini (via OpenRouter)", tier: "paid" },
      {
        id: "anthropic/claude-3.5-sonnet",
        label: "Claude 3.5 Sonnet (via OpenRouter)",
        tier: "paid",
      },
      { id: "deepseek/deepseek-chat", label: "DeepSeek Chat V3 (via OpenRouter)", tier: "paid" },
      { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash (via OpenRouter)", tier: "paid" },
    ],
    fields: [
      {
        key: "apiKey",
        label: "OpenRouter API Key",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "sk-or-v1-...",
      },
    ],
  },
];

export const INTEGRATION_PROVIDER_DEFINITIONS: readonly ProviderDefinition[] = [
  {
    slug: "telegram",
    category: "integration",
    name: "Telegram",
    description: "Connect your Telegram Bot token to receive messages and send automated replies.",
    docsHint: "Obtain a token from @BotFather on Telegram.",
    fields: [
      {
        key: "botToken",
        label: "Bot Token",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "123456789:AAH...",
      },
      {
        key: "botUsername",
        label: "Bot Username (optional)",
        type: "text",
        required: false,
        placeholder: "@your_company_bot",
      },
    ],
  },
  {
    slug: "google_sheets",
    category: "integration",
    name: "Google Sheets",
    description:
      "Configure OAuth 2.0 credentials to read and append spreadsheet rows from workflows.",
    docsHint: "Use OAuth 2.0 Client credentials from Google Cloud Console.",
    supportsOAuth: true,
    fields: [
      {
        key: "clientId",
        label: "Google OAuth Client ID",
        type: "text",
        required: true,
        placeholder: "1234567890-abc.apps.googleusercontent.com",
      },
      {
        key: "clientSecret",
        label: "Google OAuth Client Secret",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "GOCSPX-...",
      },
      {
        key: "redirectUri",
        label: "OAuth Redirect URI",
        type: "text",
        required: true,
        placeholder: "https://your-app.example/api/settings/oauth/google/callback",
      },
    ],
  },
  {
    slug: "google_services",
    category: "integration",
    name: "Google Services",
    description:
      "Shared Google Workspace credentials (Gmail, Drive, Calendar) with OAuth refresh token.",
    docsHint: "Supports OAuth refresh token verification against Google OAuth2.",
    supportsOAuth: true,
    fields: [
      {
        key: "clientId",
        label: "Google Client ID",
        type: "text",
        required: true,
        placeholder: "1234567890-abc.apps.googleusercontent.com",
      },
      {
        key: "clientSecret",
        label: "Google Client Secret",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "GOCSPX-...",
      },
      {
        key: "refreshToken",
        label: "Refresh Token (optional)",
        type: "secret",
        required: false,
        secret: true,
        placeholder: "1//0g...",
      },
    ],
  },
  {
    slug: "smtp",
    category: "integration",
    name: "Email / SMTP",
    description:
      "Send transactional workflow notifications and customer replies through your SMTP server.",
    docsHint: "Verifies real TLS/SSL SMTP login handshake via Test Connection.",
    fields: [
      {
        key: "smtpHost",
        label: "SMTP Host",
        type: "text",
        required: true,
        placeholder: "smtp.gmail.com",
      },
      {
        key: "smtpPort",
        label: "SMTP Port",
        type: "number",
        required: true,
        placeholder: "587",
        defaultValue: "587",
      },
      {
        key: "smtpUsername",
        label: "SMTP Username",
        type: "text",
        required: true,
        placeholder: "mailer@company.com",
      },
      {
        key: "smtpPassword",
        label: "SMTP Password",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "App password or SMTP secret",
      },
      {
        key: "senderEmail",
        label: "Sender Email",
        type: "text",
        required: true,
        placeholder: "noreply@company.com",
      },
      {
        key: "senderName",
        label: "Sender Name",
        type: "text",
        required: false,
        placeholder: "EzanaFlow Notifications",
      },
      {
        key: "encryption",
        label: "Encryption Method",
        type: "select",
        required: true,
        defaultValue: "tls",
        options: [
          { value: "tls", label: "TLS / STARTTLS (Port 587)" },
          { value: "ssl", label: "SSL / Implicit TLS (Port 465)" },
        ],
      },
    ],
  },
  {
    slug: "webhooks",
    category: "integration",
    name: "Webhooks",
    description:
      "Configure shared webhook secret tokens, HMAC signatures, and custom authentication headers.",
    docsHint: "Protects inbound/outbound webhook triggers with HMAC-SHA256 verification.",
    fields: [
      {
        key: "secretToken",
        label: "Secret Token",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "whsec_...",
      },
      {
        key: "signatureVerification",
        label: "Signature Verification",
        type: "select",
        required: true,
        defaultValue: "hmac_sha256",
        options: [
          { value: "hmac_sha256", label: "HMAC-SHA256 Signature Header" },
          { value: "bearer_token", label: "Bearer Token Header" },
          { value: "custom_header", label: "Custom Header Secret" },
        ],
      },
      {
        key: "signatureHeader",
        label: "Signature Header Name",
        type: "text",
        required: false,
        defaultValue: "X-EzanaFlow-Signature",
        placeholder: "X-EzanaFlow-Signature",
      },
      {
        key: "customHeadersJson",
        label: "Custom Headers (JSON)",
        type: "textarea",
        required: false,
        defaultValue: '{\n  "X-Source": "EzanaFlow"\n}',
        placeholder: '{\n  "X-Custom-Auth": "value"\n}',
      },
    ],
  },
  {
    slug: "slack",
    category: "integration",
    name: "Slack",
    description:
      "Deliver channel alerts and interactive workflow approvals with a Slack Bot token.",
    docsHint: "Planned native workflow connector; save and store Bot Token securely now.",
    planned: true,
    fields: [
      {
        key: "botToken",
        label: "Slack Bot Token",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "xoxb-...",
      },
      {
        key: "defaultChannel",
        label: "Default Channel (optional)",
        type: "text",
        required: false,
        placeholder: "#automations",
      },
    ],
  },
  {
    slug: "discord",
    category: "integration",
    name: "Discord",
    description: "Send automated workflow notifications into Discord server channels.",
    docsHint: "Supports Discord Bot Token or Webhook URL.",
    planned: true,
    fields: [
      {
        key: "webhookUrl",
        label: "Webhook URL or Bot Token",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "https://discord.com/api/webhooks/...",
      },
    ],
  },
  {
    slug: "whatsapp",
    category: "integration",
    name: "WhatsApp Business",
    description: "Connect Meta WhatsApp Cloud API access tokens and Phone Number IDs.",
    docsHint: "Obtain credentials from Meta for Developers.",
    planned: true,
    fields: [
      {
        key: "accessToken",
        label: "Cloud API Access Token",
        type: "secret",
        required: true,
        secret: true,
        placeholder: "EAAG...",
      },
      {
        key: "phoneNumberId",
        label: "Phone Number ID",
        type: "text",
        required: true,
        placeholder: "1029384756...",
      },
    ],
  },
];

export const ALL_PROVIDER_DEFINITIONS: readonly ProviderDefinition[] = [
  ...AI_PROVIDER_DEFINITIONS,
  ...INTEGRATION_PROVIDER_DEFINITIONS,
];

export function getProviderDefinition(slug: string): ProviderDefinition | undefined {
  return ALL_PROVIDER_DEFINITIONS.find((p) => p.slug === slug);
}

export function isAiProviderSlug(slug: string): slug is AiProviderSlug {
  return AI_PROVIDER_DEFINITIONS.some((p) => p.slug === slug);
}

export type SafeCredentialMetadata = {
  maskedFields: Record<string, string>;
  nonSecretFields: Record<string, string>;
  defaultModel?: string;
  availableModels?: string[];
  lastError?: string;
  lastTestedSummary?: string;
  oauthConnected?: boolean;
  oauthAccountEmail?: string;
  rateLimitInfo?: {
    remaining?: string;
    reset?: string;
    creditsRemaining?: string;
  };
};

export type SafeCredentialRecord = {
  id: string;
  organizationId: string;
  provider: CredentialProviderSlug;
  category: CredentialCategory;
  credentialName: string;
  connectionStatus: ConnectionStatus;
  lastTestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  metadata: SafeCredentialMetadata;
  source: "database" | "environment";
};

export type WorkspaceAiPreferences = {
  organizationId: string;
  defaultProvider: AiProviderSlug;
  defaultModel: string;
  updatedAt: string;
};

export type UsageSummary = {
  totalRequests: number;
  failedRequests: number;
  providerReportedTokens: number;
  estimatedTokens: number;
  estimatedCostUsd: number;
  lastApiRequestAt: string | null;
  byProvider: Array<{
    provider: string;
    requests: number;
    failed: number;
    tokens: number;
    usageSource: "provider_reported" | "estimated" | "mixed";
    lastRequestAt: string | null;
    rateLimitRemaining: string | null;
    rateLimitReset: string | null;
  }>;
  recentLogs: Array<{
    id: string;
    provider: string;
    model: string;
    operation: string;
    status: "success" | "error";
    totalTokens: number | null;
    estimatedCostUsd: number | null;
    usageSource: "provider_reported" | "estimated";
    rateLimitRemaining: string | null;
    errorMessage: string | null;
    createdAt: string;
  }>;
};
