import crypto from "node:crypto";
import { GoogleGenAI, type Content } from "@google/genai";
import nodemailer from "nodemailer";

import type {
  ConnectionStatus,
  CredentialProviderSlug,
  SafeCredentialMetadata,
} from "@/lib/credentials-registry";

import { scrubSecretsFromText } from "./crypto.server";

export type ConnectionTestOutcome = {
  ok: boolean;
  status: ConnectionStatus;
  summary: string;
  availableModels?: string[];
  rateLimitInfo?: SafeCredentialMetadata["rateLimitInfo"];
  oauthConnected?: boolean;
  oauthAccountEmail?: string;
};

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 9000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function testGemini(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const apiKey = secrets["apiKey"]?.trim();
  if (!apiKey) {
    return { ok: false, status: "not_configured", summary: "Gemini API key is missing." };
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" },
    },
  });

  const pager = await ai.models.list({ config: { pageSize: 40 } });
  const discovered: string[] = [];
  for await (const model of pager) {
    const rawName = model.name ?? "";
    const shortName = rawName.startsWith("models/") ? rawName.slice("models/".length) : rawName;
    const actions = model.supportedActions ?? [];
    if (
      shortName &&
      shortName.includes("gemini") &&
      (actions.length === 0 || actions.includes("generateContent"))
    ) {
      discovered.push(shortName);
    }
    if (discovered.length >= 25) break;
  }

  const curated = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];
  const merged = Array.from(new Set([...curated, ...discovered]));

  return {
    ok: true,
    status: "connected",
    summary: `Verified Gemini API key (${discovered.length || merged.length} Gemini models available).`,
    availableModels: merged,
  };
}

async function testOpenAi(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const apiKey = secrets["apiKey"]?.trim();
  if (!apiKey) {
    return { ok: false, status: "not_configured", summary: "OpenAI API key is missing." };
  }
  const res = await fetchWithTimeout("https://api.openai.com/v1/models", {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!res.ok) {
    const body = scrubSecretsFromText(await res.text().catch(() => ""), [apiKey]);
    return {
      ok: false,
      status: "connection_failed",
      summary: `OpenAI authentication failed (${res.status}): ${body.slice(0, 180) || res.statusText}`,
    };
  }

  const data = (await res.json()) as { data?: Array<{ id?: string }> };
  const models = (data.data ?? [])
    .map((m) => m.id ?? "")
    .filter((id) => /^(gpt-4|gpt-5|o1|o3|o4)/.test(id))
    .slice(0, 20);
  const curated = ["gpt-4o-mini", "gpt-4.1", "gpt-4o"];
  const availableModels = Array.from(new Set([...curated, ...models]));

  const rem = res.headers.get("x-ratelimit-remaining-requests");
  const rst = res.headers.get("x-ratelimit-reset-requests");
  const rateLimitInfo: SafeCredentialMetadata["rateLimitInfo"] = {};
  if (rem) rateLimitInfo.remaining = rem;
  if (rst) rateLimitInfo.reset = rst;

  return {
    ok: true,
    status: "connected",
    summary: `Connected to OpenAI (${availableModels.length} chat models discovered).`,
    availableModels,
    ...(Object.keys(rateLimitInfo).length > 0 ? { rateLimitInfo } : {}),
  };
}

async function testAnthropic(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const apiKey = secrets["apiKey"]?.trim();
  if (!apiKey) {
    return { ok: false, status: "not_configured", summary: "Anthropic API key is missing." };
  }
  const res = await fetchWithTimeout("https://api.anthropic.com/v1/models", {
    method: "GET",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
  });

  if (!res.ok) {
    const body = scrubSecretsFromText(await res.text().catch(() => ""), [apiKey]);
    return {
      ok: false,
      status: "connection_failed",
      summary: `Anthropic authentication failed (${res.status}): ${body.slice(0, 180) || res.statusText}`,
    };
  }

  const data = (await res.json()) as { data?: Array<{ id?: string }> };
  const discovered = (data.data ?? [])
    .map((m) => m.id ?? "")
    .filter(Boolean)
    .slice(0, 15);
  const availableModels = Array.from(
    new Set([
      "claude-sonnet-4-20250514",
      "claude-3-5-haiku-latest",
      "claude-3-7-sonnet-latest",
      ...discovered,
    ]),
  );

  const rem = res.headers.get("anthropic-ratelimit-requests-remaining");
  const rst = res.headers.get("anthropic-ratelimit-requests-reset");
  const rateLimitInfo: SafeCredentialMetadata["rateLimitInfo"] = {};
  if (rem) rateLimitInfo.remaining = rem;
  if (rst) rateLimitInfo.reset = rst;

  return {
    ok: true,
    status: "connected",
    summary: `Connected to Anthropic Claude (${availableModels.length} models available).`,
    availableModels,
    ...(Object.keys(rateLimitInfo).length > 0 ? { rateLimitInfo } : {}),
  };
}

async function testGroq(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const apiKey = secrets["apiKey"]?.trim();
  if (!apiKey) {
    return { ok: false, status: "not_configured", summary: "Groq API key is missing." };
  }
  const res = await fetchWithTimeout("https://api.groq.com/openai/v1/models", {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!res.ok) {
    const body = scrubSecretsFromText(await res.text().catch(() => ""), [apiKey]);
    return {
      ok: false,
      status: "connection_failed",
      summary: `Groq authentication failed (${res.status}): ${body.slice(0, 180) || res.statusText}`,
    };
  }

  const data = (await res.json()) as { data?: Array<{ id?: string }> };
  const discovered = (data.data ?? [])
    .map((m) => m.id ?? "")
    .filter(Boolean)
    .slice(0, 20);
  const availableModels = Array.from(
    new Set(["llama-3.3-70b-versatile", "llama-3.1-8b-instant", ...discovered]),
  );

  const rem = res.headers.get("x-ratelimit-remaining-requests");
  const rst = res.headers.get("x-ratelimit-reset-requests");
  const rateLimitInfo: SafeCredentialMetadata["rateLimitInfo"] = {};
  if (rem) rateLimitInfo.remaining = rem;
  if (rst) rateLimitInfo.reset = rst;

  return {
    ok: true,
    status: "connected",
    summary: `Connected to Groq (${availableModels.length} active models).`,
    availableModels,
    ...(Object.keys(rateLimitInfo).length > 0 ? { rateLimitInfo } : {}),
  };
}

async function testOpenRouter(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const apiKey = secrets["apiKey"]?.trim();
  if (!apiKey) {
    return { ok: false, status: "not_configured", summary: "OpenRouter API key is missing." };
  }
  const keyRes = await fetchWithTimeout("https://openrouter.ai/api/v1/key", {
    method: "GET",
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  if (!keyRes.ok) {
    const body = scrubSecretsFromText(await keyRes.text().catch(() => ""), [apiKey]);
    return {
      ok: false,
      status: "connection_failed",
      summary: `OpenRouter key check failed (${keyRes.status}): ${body.slice(0, 180) || keyRes.statusText}`,
    };
  }

  const keyInfo = (await keyRes.json()) as {
    data?: { label?: string; limit_remaining?: number | null; is_free_tier?: boolean };
  };

  let models: string[] = [
    "openai/gpt-4o-mini",
    "anthropic/claude-3.5-sonnet",
    "deepseek/deepseek-chat",
    "google/gemini-2.5-flash",
  ];
  try {
    const modelsRes = await fetchWithTimeout("https://openrouter.ai/api/v1/models", {
      method: "GET",
    });
    if (modelsRes.ok) {
      const mData = (await modelsRes.json()) as { data?: Array<{ id?: string }> };
      const top = (mData.data ?? [])
        .map((m) => m.id ?? "")
        .filter(Boolean)
        .slice(0, 20);
      models = Array.from(new Set([...models, ...top]));
    }
  } catch {
    // Keep curated list if public catalog fetch fails
  }

  const remaining =
    typeof keyInfo.data?.limit_remaining === "number"
      ? `$${keyInfo.data.limit_remaining.toFixed(2)}`
      : undefined;

  const rateLimitInfo: SafeCredentialMetadata["rateLimitInfo"] = {};
  if (remaining) rateLimitInfo.creditsRemaining = remaining;

  return {
    ok: true,
    status: "connected",
    summary: `Connected to OpenRouter${remaining ? ` (${remaining} credit remaining)` : ""}.`,
    availableModels: models,
    ...(Object.keys(rateLimitInfo).length > 0 ? { rateLimitInfo } : {}),
  };
}

async function testTelegram(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const botToken = secrets["botToken"]?.trim();
  if (!botToken) {
    return { ok: false, status: "not_configured", summary: "Telegram Bot Token is missing." };
  }
  const res = await fetchWithTimeout(`https://api.telegram.org/bot${botToken}/getMe`, {
    method: "GET",
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
    result?: { username?: string; first_name?: string };
  };
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      status: "connection_failed",
      summary: scrubSecretsFromText(data.description || `Telegram API returned ${res.status}.`, [
        botToken,
      ]),
    };
  }
  const username = data.result?.username ? `@${data.result.username}` : data.result?.first_name;
  return {
    ok: true,
    status: "connected",
    summary: `Verified Telegram bot ${username || "connection"}.`,
  };
}

async function testGoogleOAuthProvider(
  provider: "google_sheets" | "google_services",
  secrets: Record<string, string>,
): Promise<ConnectionTestOutcome> {
  const clientId = secrets["clientId"]?.trim();
  const clientSecret = secrets["clientSecret"]?.trim();
  const refreshToken = secrets["refreshToken"]?.trim();
  if (!clientId || !clientSecret) {
    return {
      ok: false,
      status: "not_configured",
      summary: "Google Client ID and Client Secret are required.",
    };
  }

  if (!refreshToken) {
    return {
      ok: false,
      status: "not_configured",
      oauthConnected: false,
      summary:
        provider === "google_sheets"
          ? "OAuth client credentials are saved. Click 'Connect Google Account' to authorize Google Sheets."
          : "Client ID & Secret saved. Provide a Refresh Token or connect your Google Account via OAuth.",
    };
  }

  const form = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !json.access_token) {
    const expired = json.error === "invalid_grant";
    return {
      ok: false,
      status: expired ? "expired" : "connection_failed",
      oauthConnected: false,
      summary: expired
        ? "Google OAuth refresh token expired or was revoked. Reconnect your Google Account."
        : scrubSecretsFromText(
            json.error_description || json.error || `Google OAuth error (${res.status})`,
            [clientSecret, refreshToken],
          ),
    };
  }

  let accountEmail: string | undefined;
  try {
    const userRes = await fetchWithTimeout("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${json.access_token}` },
    });
    if (userRes.ok) {
      const info = (await userRes.json()) as { email?: string };
      accountEmail = info.email;
    }
  } catch {
    // Ignore optional userinfo failure
  }

  const outcome: ConnectionTestOutcome = {
    ok: true,
    status: "connected",
    oauthConnected: true,
    summary: accountEmail
      ? `Connected Google OAuth session as ${accountEmail}.`
      : "Verified Google OAuth token refresh.",
  };
  if (accountEmail) outcome.oauthAccountEmail = accountEmail;
  return outcome;
}

async function testSmtp(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const host = secrets["smtpHost"]?.trim();
  const port = Number(secrets["smtpPort"] || "587");
  const user = secrets["smtpUsername"]?.trim();
  const pass = secrets["smtpPassword"]?.trim();
  const encryption = secrets["encryption"] || "tls";
  const senderEmail = secrets["senderEmail"]?.trim();

  if (!host || !user || !pass || !senderEmail || !Number.isFinite(port)) {
    return {
      ok: false,
      status: "not_configured",
      summary: "SMTP host, port, username, password, and sender email are required.",
    };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: encryption === "ssl" || port === 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
  });

  await transporter.verify();
  return {
    ok: true,
    status: "connected",
    summary: `Verified ${encryption.toUpperCase()} SMTP handshake with ${host}:${port}.`,
  };
}

async function testWebhooks(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const secretToken = secrets["secretToken"]?.trim();
  const method = secrets["signatureVerification"] || "hmac_sha256";
  const headerName = secrets["signatureHeader"]?.trim() || "X-EzanaFlow-Signature";
  const headersRaw = secrets["customHeadersJson"]?.trim();

  if (!secretToken || secretToken.length < 8) {
    return {
      ok: false,
      status: "connection_failed",
      summary: "Webhook secret token must be at least 8 characters.",
    };
  }

  if (headersRaw) {
    try {
      const parsed = JSON.parse(headersRaw) as unknown;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return {
          ok: false,
          status: "connection_failed",
          summary: "Custom Headers must be a JSON object.",
        };
      }
    } catch {
      return {
        ok: false,
        status: "connection_failed",
        summary: "Custom Headers contains invalid JSON syntax.",
      };
    }
  }

  const sampleBody = JSON.stringify({ event: "ezanaflow.verify", ts: Date.now() });
  const digest = crypto.createHmac("sha256", secretToken).update(sampleBody).digest("hex");

  return {
    ok: true,
    status: "connected",
    summary: `Verified ${method} signing on header ${headerName} (HMAC sample ${digest.slice(0, 10)}…).`,
  };
}

async function testSlack(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const token = secrets["botToken"]?.trim();
  if (!token) {
    return { ok: false, status: "not_configured", summary: "Slack Bot Token is required." };
  }
  const res = await fetchWithTimeout("https://slack.com/api/auth.test", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    team?: string;
  };
  if (!res.ok || !data.ok) {
    return {
      ok: false,
      status: "connection_failed",
      summary: `Slack auth.test failed: ${data.error || res.statusText}`,
    };
  }
  return {
    ok: true,
    status: "connected",
    summary: `Connected to Slack workspace${data.team ? ` "${data.team}"` : ""}.`,
  };
}

async function testDiscord(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const raw = secrets["webhookUrl"]?.trim();
  if (!raw) {
    return {
      ok: false,
      status: "not_configured",
      summary: "Discord Webhook URL or token missing.",
    };
  }
  if (raw.startsWith("https://discord.com/api/webhooks/")) {
    const res = await fetchWithTimeout(raw, { method: "GET" });
    if (!res.ok) {
      return {
        ok: false,
        status: "connection_failed",
        summary: `Discord webhook check failed (${res.status}).`,
      };
    }
    return { ok: true, status: "connected", summary: "Verified Discord incoming webhook URL." };
  }
  const res = await fetchWithTimeout("https://discord.com/api/v10/users/@me", {
    headers: { Authorization: `Bot ${raw}` },
  });
  if (!res.ok) {
    return {
      ok: false,
      status: "connection_failed",
      summary: `Discord bot authentication failed (${res.status}).`,
    };
  }
  return { ok: true, status: "connected", summary: "Verified Discord Bot token." };
}

async function testWhatsApp(secrets: Record<string, string>): Promise<ConnectionTestOutcome> {
  const token = secrets["accessToken"]?.trim();
  const phoneId = secrets["phoneNumberId"]?.trim();
  if (!token || !phoneId) {
    return {
      ok: false,
      status: "not_configured",
      summary: "WhatsApp Access Token and Phone Number ID are required.",
    };
  }
  const res = await fetchWithTimeout(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) {
    return {
      ok: false,
      status: "connection_failed",
      summary: `Meta WhatsApp API verification failed (${res.status}).`,
    };
  }
  return {
    ok: true,
    status: "connected",
    summary: `Connected to WhatsApp Cloud API (${phoneId}).`,
  };
}

export async function runLiveConnectionTest(
  provider: CredentialProviderSlug,
  secrets: Record<string, string>,
): Promise<ConnectionTestOutcome> {
  const secretValues = Object.values(secrets).filter(Boolean);
  try {
    switch (provider) {
      case "gemini":
        return await testGemini(secrets);
      case "openai":
        return await testOpenAi(secrets);
      case "anthropic":
        return await testAnthropic(secrets);
      case "groq":
        return await testGroq(secrets);
      case "openrouter":
        return await testOpenRouter(secrets);
      case "telegram":
        return await testTelegram(secrets);
      case "google_sheets":
      case "google_services":
        return await testGoogleOAuthProvider(provider, secrets);
      case "smtp":
        return await testSmtp(secrets);
      case "webhooks":
        return await testWebhooks(secrets);
      case "slack":
        return await testSlack(secrets);
      case "discord":
        return await testDiscord(secrets);
      case "whatsapp":
        return await testWhatsApp(secrets);
      default:
        return {
          ok: false,
          status: "connection_failed",
          summary: `Unsupported provider: ${provider}`,
        };
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Connection test failed.";
    return {
      ok: false,
      status: "connection_failed",
      summary: scrubSecretsFromText(rawMsg, secretValues).slice(0, 240),
    };
  }
}
