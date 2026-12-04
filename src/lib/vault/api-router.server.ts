import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

import { getProviderStatus } from "@/lib/ai/providers.server";
import {
  ALL_PROVIDER_DEFINITIONS,
  getProviderDefinition,
  isAiProviderSlug,
  type CredentialProviderSlug,
} from "@/lib/credentials-registry";

import {
  VaultAuthError,
  authenticateWorkspaceRequest,
  canManageCredentials,
  canReadCredentials,
  canReadUsage,
} from "./auth.server";
import {
  decryptSecrets,
  encryptSecrets,
  scrubSecretsFromText,
  signOAuthState,
  verifyOAuthState,
} from "./crypto.server";
import {
  deleteCredentialById,
  getAiPreferences,
  getCredentialRowById,
  getDecryptedProviderSecrets,
  getUsageSummary,
  listCredentials,
  setAiPreferences,
  updateCredentialSecretsAndMeta,
  upsertCredential,
} from "./store.server";
import { runLiveConnectionTest } from "./testers.server";

const PENDING_OAUTH_FILE = path.resolve(process.cwd(), ".data", "oauth-pending.json");

type PendingOAuthRecord = {
  nonce: string;
  organizationId: string;
  userId: string;
  provider: "google_sheets" | "google_services";
  redirectUri: string;
  returnTo: string;
  encryptedClient: string;
  expiresAt: number;
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function readPendingOAuth(): PendingOAuthRecord[] {
  try {
    if (!fs.existsSync(PENDING_OAUTH_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(PENDING_OAUTH_FILE, "utf8")) as unknown;
    return Array.isArray(parsed) ? (parsed as PendingOAuthRecord[]) : [];
  } catch {
    return [];
  }
}

function savePendingOAuth(records: PendingOAuthRecord[]): void {
  fs.mkdirSync(path.dirname(PENDING_OAUTH_FILE), { recursive: true, mode: 0o700 });
  const now = Date.now();
  const active = records.filter((r) => r.expiresAt > now).slice(-50);
  fs.writeFileSync(PENDING_OAUTH_FILE, JSON.stringify(active, null, 2), { mode: 0o600 });
}

function isSameOriginOrLocal(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    if (originUrl.host === reqUrl.host) return true;
    const forwardedHost = request.headers.get("x-forwarded-host");
    if (forwardedHost && originUrl.host === forwardedHost) return true;
    return false;
  } catch {
    return false;
  }
}

const VALID_PROVIDERS = new Set(ALL_PROVIDER_DEFINITIONS.map((d) => d.slug));

const upsertSchema = z.object({
  organizationId: z.string().uuid().optional(),
  provider: z
    .string()
    .refine((v): v is CredentialProviderSlug => VALID_PROVIDERS.has(v as CredentialProviderSlug), {
      message: "Unsupported credential provider.",
    }),
  credentialName: z.string().trim().min(1).max(80).optional(),
  defaultModel: z.string().trim().max(120).optional(),
  fields: z.record(z.string(), z.string().max(4000)),
});

const updateSchema = z.object({
  organizationId: z.string().uuid().optional(),
  credentialName: z.string().trim().min(1).max(80).optional(),
  defaultModel: z.string().trim().max(120).optional(),
  fields: z.record(z.string(), z.string().max(4000)).optional(),
});

const aiPrefSchema = z.object({
  organizationId: z.string().uuid().optional(),
  defaultProvider: z.string().refine(isAiProviderSlug, {
    message: "Unsupported AI provider.",
  }),
  defaultModel: z.string().trim().min(1).max(160),
});

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new Error("Invalid JSON request body.");
  }
}

export async function handleSettingsApiRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/settings/")) {
    return null;
  }

  if (url.pathname === "/api/settings/oauth/google/callback" && request.method === "GET") {
    return handleGoogleOAuthCallback(url);
  }

  if (request.method !== "GET" && !isSameOriginOrLocal(request)) {
    return jsonResponse({ error: "Cross-origin write request rejected." }, 403);
  }

  try {
    const requestedOrgId = url.searchParams.get("organizationId");

    if (url.pathname === "/api/settings/credentials" && request.method === "GET") {
      const ctx = await authenticateWorkspaceRequest(request, requestedOrgId);
      if (!canReadCredentials(ctx.role)) {
        return jsonResponse(
          { error: "Your role does not allow viewing workspace credentials." },
          403,
        );
      }
      const credentials = await listCredentials(ctx);
      return jsonResponse({
        organizationId: ctx.organizationId,
        role: ctx.role,
        canManage: canManageCredentials(ctx.role),
        credentials,
        envFallbackProviders: getProviderStatus(),
      });
    }

    if (url.pathname === "/api/settings/credentials" && request.method === "POST") {
      const body = upsertSchema.parse(await readJsonBody(request));
      const ctx = await authenticateWorkspaceRequest(
        request,
        body.organizationId ?? requestedOrgId,
      );
      if (!canManageCredentials(ctx.role)) {
        return jsonResponse(
          { error: "Only workspace owners, admins, or developers can save credentials." },
          403,
        );
      }
      const saved = await upsertCredential(ctx, {
        provider: body.provider,
        ...(body.credentialName ? { credentialName: body.credentialName } : {}),
        fields: body.fields,
        ...(body.defaultModel ? { defaultModel: body.defaultModel } : {}),
        preserveOAuth: true,
      });
      return jsonResponse({ credential: saved }, 201);
    }

    const credIdMatch = /^\/api\/settings\/credentials\/([0-9a-fA-F-]+)$/.exec(url.pathname);
    if (credIdMatch) {
      const id = credIdMatch[1]!;
      if (request.method === "PUT") {
        const body = updateSchema.parse(await readJsonBody(request));
        const ctx = await authenticateWorkspaceRequest(
          request,
          body.organizationId ?? requestedOrgId,
        );
        if (!canManageCredentials(ctx.role)) {
          return jsonResponse(
            { error: "Only owners, admins, or developers can update credentials." },
            403,
          );
        }
        const updated = await updateCredentialSecretsAndMeta(ctx, id, {
          ...(body.credentialName ? { credentialName: body.credentialName } : {}),
          ...(body.defaultModel ? { defaultModel: body.defaultModel } : {}),
          ...(body.fields ? { fields: body.fields, connectionStatus: "not_configured" } : {}),
        });
        if (!updated) return jsonResponse({ error: "Credential not found." }, 404);
        return jsonResponse({ credential: updated });
      }

      if (request.method === "DELETE") {
        const ctx = await authenticateWorkspaceRequest(request, requestedOrgId);
        if (!canManageCredentials(ctx.role)) {
          return jsonResponse(
            { error: "Only owners, admins, or developers can delete credentials." },
            403,
          );
        }
        const deleted = await deleteCredentialById(ctx, id);
        if (!deleted) return jsonResponse({ error: "Credential not found." }, 404);
        return jsonResponse({ deleted: true });
      }
    }

    const testMatch = /^\/api\/settings\/credentials\/([0-9a-fA-F-]+)\/test$/.exec(url.pathname);
    if (testMatch && request.method === "POST") {
      const id = testMatch[1]!;
      const ctx = await authenticateWorkspaceRequest(request, requestedOrgId);
      if (!canManageCredentials(ctx.role)) {
        return jsonResponse(
          { error: "Only owners, admins, or developers can test connections." },
          403,
        );
      }
      const row = await getCredentialRowById(ctx, id);
      if (!row) return jsonResponse({ error: "Credential not found." }, 404);

      const provider = row.provider as CredentialProviderSlug;
      const secrets = decryptSecrets(row.encrypted_credentials);
      const outcome = await runLiveConnectionTest(provider, secrets);
      const testedAt = new Date().toISOString();

      const metaPatch: {
        availableModels?: string[];
        rateLimitInfo?: typeof outcome.rateLimitInfo;
        oauthConnected?: boolean;
        oauthAccountEmail?: string;
        lastTestedSummary?: string;
        lastError?: string;
      } = {
        lastTestedSummary: outcome.summary,
      };
      if (outcome.availableModels) metaPatch.availableModels = outcome.availableModels;
      if (outcome.rateLimitInfo) metaPatch.rateLimitInfo = outcome.rateLimitInfo;
      if (typeof outcome.oauthConnected === "boolean")
        metaPatch.oauthConnected = outcome.oauthConnected;
      if (outcome.oauthAccountEmail) metaPatch.oauthAccountEmail = outcome.oauthAccountEmail;
      if (!outcome.ok) metaPatch.lastError = outcome.summary;

      const updated = await updateCredentialSecretsAndMeta(ctx, id, {
        connectionStatus: outcome.status,
        lastTestedAt: testedAt,
        metadataPatch: metaPatch,
      });

      return jsonResponse({
        credential: updated,
        testResult: {
          ok: outcome.ok,
          status: outcome.status,
          summary: outcome.summary,
          testedAt,
          availableModels: outcome.availableModels ?? [],
        },
      });
    }

    if (url.pathname === "/api/settings/ai-preferences" && request.method === "GET") {
      const ctx = await authenticateWorkspaceRequest(request, requestedOrgId);
      if (!canReadCredentials(ctx.role)) {
        return jsonResponse({ error: "Access denied." }, 403);
      }
      const preferences = await getAiPreferences(ctx);
      return jsonResponse({ preferences });
    }

    if (url.pathname === "/api/settings/ai-preferences" && request.method === "PUT") {
      const body = aiPrefSchema.parse(await readJsonBody(request));
      const ctx = await authenticateWorkspaceRequest(
        request,
        body.organizationId ?? requestedOrgId,
      );
      if (!canManageCredentials(ctx.role)) {
        return jsonResponse(
          { error: "Only owners, admins, or developers can change default AI preferences." },
          403,
        );
      }
      const preferences = await setAiPreferences(ctx, {
        defaultProvider: body.defaultProvider,
        defaultModel: body.defaultModel,
      });
      return jsonResponse({ preferences });
    }

    if (url.pathname === "/api/settings/usage" && request.method === "GET") {
      const ctx = await authenticateWorkspaceRequest(request, requestedOrgId);
      if (!canReadUsage(ctx.role)) {
        return jsonResponse({ error: "Access denied." }, 403);
      }
      const usage = await getUsageSummary(ctx);
      return jsonResponse({ usage });
    }

    if (url.pathname === "/api/settings/oauth/google/start" && request.method === "POST") {
      const body = z
        .object({
          organizationId: z.string().uuid().optional(),
          provider: z.enum(["google_sheets", "google_services"]),
          returnTo: z.string().max(200).optional(),
        })
        .parse(await readJsonBody(request));

      const ctx = await authenticateWorkspaceRequest(
        request,
        body.organizationId ?? requestedOrgId,
      );
      if (!canManageCredentials(ctx.role)) {
        return jsonResponse(
          { error: "Only owners, admins, or developers can connect Google OAuth." },
          403,
        );
      }

      const stored = await getDecryptedProviderSecrets(ctx.organizationId, body.provider, ctx);
      if (!stored) {
        return jsonResponse(
          { error: "Save your Google OAuth Client ID and Client Secret first before connecting." },
          400,
        );
      }
      const clientId = stored.secrets["clientId"]?.trim();
      const clientSecret = stored.secrets["clientSecret"]?.trim();
      if (!clientId || !clientSecret) {
        return jsonResponse(
          { error: "Google OAuth Client ID and Client Secret are required." },
          400,
        );
      }

      const defaultOrigin = `${url.protocol}//${request.headers.get("x-forwarded-host") || url.host}`;
      const redirectUri =
        stored.secrets["redirectUri"]?.trim() ||
        `${defaultOrigin}/api/settings/oauth/google/callback`;
      const returnTo =
        body.returnTo && body.returnTo.startsWith("/") && !body.returnTo.startsWith("//")
          ? body.returnTo
          : "/dashboard/settings/api-keys";

      const nonce = crypto.randomBytes(16).toString("hex");
      const expiresAt = Date.now() + 15 * 60 * 1000;

      const records = readPendingOAuth();
      records.push({
        nonce,
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        provider: body.provider,
        redirectUri,
        returnTo,
        encryptedClient: encryptSecrets({ clientId, clientSecret }),
        expiresAt,
      });
      savePendingOAuth(records);

      const state = signOAuthState({ nonce, organizationId: ctx.organizationId, exp: expiresAt });
      const scopes =
        body.provider === "google_sheets"
          ? [
              "openid",
              "email",
              "https://www.googleapis.com/auth/spreadsheets",
              "https://www.googleapis.com/auth/drive.readonly",
            ]
          : [
              "openid",
              "email",
              "https://www.googleapis.com/auth/spreadsheets",
              "https://www.googleapis.com/auth/gmail.send",
              "https://www.googleapis.com/auth/calendar",
              "https://www.googleapis.com/auth/drive.readonly",
            ];

      const authParams = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: scopes.join(" "),
        access_type: "offline",
        prompt: "consent",
        state,
      });

      return jsonResponse({
        authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
      });
    }

    if (url.pathname === "/api/settings/oauth/google/disconnect" && request.method === "POST") {
      const body = z
        .object({
          organizationId: z.string().uuid().optional(),
          provider: z.enum(["google_sheets", "google_services"]),
        })
        .parse(await readJsonBody(request));

      const ctx = await authenticateWorkspaceRequest(
        request,
        body.organizationId ?? requestedOrgId,
      );
      if (!canManageCredentials(ctx.role)) {
        return jsonResponse({ error: "Access denied." }, 403);
      }

      const stored = await getDecryptedProviderSecrets(ctx.organizationId, body.provider, ctx);
      if (!stored) {
        return jsonResponse({ error: "Credential not found." }, 404);
      }

      const updated = await updateCredentialSecretsAndMeta(ctx, stored.row.id, {
        extraSecrets: { refreshToken: null, accessToken: null },
        connectionStatus: "not_configured",
        metadataPatch: {
          oauthConnected: false,
          lastTestedSummary: "Google OAuth disconnected.",
        },
      });

      return jsonResponse({ credential: updated });
    }

    return jsonResponse({ error: "Endpoint not found." }, 404);
  } catch (err) {
    if (err instanceof VaultAuthError) {
      return jsonResponse({ error: err.message }, err.status);
    }
    if (err instanceof z.ZodError) {
      return jsonResponse({ error: err.issues[0]?.message ?? "Invalid request payload." }, 400);
    }
    const raw = err instanceof Error ? err.message : "Unexpected vault error.";
    console.error("[vault-api]", scrubSecretsFromText(raw));
    return jsonResponse({ error: scrubSecretsFromText(raw) }, 400);
  }
}

async function handleGoogleOAuthCallback(url: URL): Promise<Response> {
  const oauthError = url.searchParams.get("error");
  const stateParam = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";

  const verified = verifyOAuthState<{ nonce?: string; organizationId?: string; exp?: number }>(
    stateParam,
  );
  if (!verified?.nonce || !verified.exp || Date.now() > verified.exp) {
    return new Response(null, {
      status: 302,
      headers: { Location: "/dashboard/settings/api-keys?oauth_error=expired_state" },
    });
  }

  const allPending = readPendingOAuth();
  const pending = allPending.find((p) => p.nonce === verified.nonce);
  savePendingOAuth(allPending.filter((p) => p.nonce !== verified.nonce));

  if (!pending) {
    return new Response(null, {
      status: 302,
      headers: { Location: "/dashboard/settings/api-keys?oauth_error=invalid_state" },
    });
  }

  const targetBase = pending.returnTo || "/dashboard/settings/api-keys";
  if (oauthError || !code) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${targetBase}?oauth_error=${encodeURIComponent(oauthError || "access_denied")}`,
      },
    });
  }

  try {
    const clientCreds = decryptSecrets(pending.encryptedClient);
    const clientId = clientCreds["clientId"] ?? "";
    const clientSecret = clientCreds["clientSecret"] ?? "";

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: pending.redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${targetBase}?oauth_error=${encodeURIComponent(
            tokenJson.error_description || tokenJson.error || "token_exchange_failed",
          )}`,
        },
      });
    }

    let accountEmail: string | undefined;
    try {
      const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (infoRes.ok) {
        const info = (await infoRes.json()) as { email?: string };
        accountEmail = info.email;
      }
    } catch {
      // Optional userinfo
    }

    await saveOAuthTokensFromCallback({
      organizationId: pending.organizationId,
      provider: pending.provider,
      accessToken: tokenJson.access_token,
      ...(tokenJson.refresh_token ? { refreshToken: tokenJson.refresh_token } : {}),
      ...(accountEmail ? { accountEmail } : {}),
    });

    const defName = getProviderDefinition(pending.provider)?.name ?? pending.provider;
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${targetBase}?oauth_connected=${encodeURIComponent(defName)}`,
      },
    });
  } catch {
    return new Response(null, {
      status: 302,
      headers: { Location: `${targetBase}?oauth_error=oauth_callback_failed` },
    });
  }
}
