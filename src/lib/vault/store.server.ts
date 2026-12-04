import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { Json } from "@/integrations/supabase/types";
import {
  getProviderDefinition,
  isAiProviderSlug,
  type AiProviderSlug,
  type ConnectionStatus,
  type CredentialCategory,
  type CredentialProviderSlug,
  type SafeCredentialMetadata,
  type SafeCredentialRecord,
  type UsageSummary,
  type WorkspaceAiPreferences,
} from "@/lib/credentials-registry";

import type { AuthenticatedWorkspaceContext } from "./auth.server";
import { decryptSecrets, encryptSecrets, maskSecretValue } from "./crypto.server";

const VAULT_DIR = path.resolve(process.cwd(), ".data");
const VAULT_FILE = path.join(VAULT_DIR, "ezanaflow-vault.json");

type StoredCredentialRow = {
  id: string;
  organization_id: string;
  user_id: string;
  provider: string;
  category: CredentialCategory;
  credential_name: string;
  encrypted_credentials: string;
  credential_metadata: Record<string, unknown>;
  connection_status: ConnectionStatus;
  last_tested_at: string | null;
  created_at: string;
  updated_at: string;
};

type StoredAiPrefRow = {
  id: string;
  organization_id: string;
  default_provider: AiProviderSlug;
  default_model: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

type StoredUsageLogRow = {
  id: string;
  organization_id: string;
  user_id: string | null;
  provider: string;
  model: string;
  operation: string;
  status: "success" | "error";
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
  estimated_cost_usd: number | null;
  usage_source: "provider_reported" | "estimated";
  rate_limit_remaining: string | null;
  error_message: string | null;
  created_at: string;
};

type LocalVaultSchema = {
  credentials: StoredCredentialRow[];
  aiPreferences: StoredAiPrefRow[];
  usageLogs: StoredUsageLogRow[];
};

let writeLock: Promise<void> = Promise.resolve();

function withFileLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeLock.then(fn, fn);
  writeLock = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function readLocalVault(): LocalVaultSchema {
  try {
    if (!fs.existsSync(VAULT_FILE)) {
      return { credentials: [], aiPreferences: [], usageLogs: [] };
    }
    const raw = fs.readFileSync(VAULT_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalVaultSchema>;
    return {
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
      aiPreferences: Array.isArray(parsed.aiPreferences) ? parsed.aiPreferences : [],
      usageLogs: Array.isArray(parsed.usageLogs) ? parsed.usageLogs : [],
    };
  } catch {
    return { credentials: [], aiPreferences: [], usageLogs: [] };
  }
}

function writeLocalVault(data: LocalVaultSchema): void {
  fs.mkdirSync(VAULT_DIR, { recursive: true, mode: 0o700 });
  const tmp = `${VAULT_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, VAULT_FILE);
}

function isSupabaseSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: string; message?: string };
  const code = record.code ?? "";
  const msg = (record.message ?? "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

function sanitizeMetadata(
  provider: CredentialProviderSlug,
  secrets: Record<string, string>,
  extra?: Partial<SafeCredentialMetadata>,
): SafeCredentialMetadata {
  const def = getProviderDefinition(provider);
  const maskedFields: Record<string, string> = {};
  const nonSecretFields: Record<string, string> = {};

  if (def) {
    for (const f of def.fields) {
      const val = secrets[f.key] ?? "";
      if (f.secret) {
        if (val) maskedFields[f.key] = maskSecretValue(val);
      } else if (val) {
        nonSecretFields[f.key] = val;
      }
    }
  }
  if (secrets["refreshToken"]) {
    maskedFields["refreshToken"] = maskSecretValue(secrets["refreshToken"]);
  }
  if (secrets["accessToken"] && !maskedFields["accessToken"]) {
    maskedFields["accessToken"] = maskSecretValue(secrets["accessToken"]);
  }

  const meta: SafeCredentialMetadata = {
    maskedFields,
    nonSecretFields,
  };
  const dModel = extra?.defaultModel ?? def?.defaultModel;
  if (dModel) meta.defaultModel = dModel;
  if (extra?.availableModels) meta.availableModels = extra.availableModels;
  if (extra?.lastError) meta.lastError = extra.lastError;
  if (extra?.lastTestedSummary) meta.lastTestedSummary = extra.lastTestedSummary;
  if (typeof extra?.oauthConnected === "boolean") meta.oauthConnected = extra.oauthConnected;
  if (extra?.oauthAccountEmail) meta.oauthAccountEmail = extra.oauthAccountEmail;
  if (extra?.rateLimitInfo) meta.rateLimitInfo = extra.rateLimitInfo;

  return meta;
}

function toSafeCredentialRecord(row: StoredCredentialRow): SafeCredentialRecord {
  const rawMeta = (row.credential_metadata ?? {}) as Partial<SafeCredentialMetadata>;
  const metadata: SafeCredentialMetadata = {
    maskedFields: rawMeta.maskedFields ?? {},
    nonSecretFields: rawMeta.nonSecretFields ?? {},
  };
  if (rawMeta.defaultModel) metadata.defaultModel = rawMeta.defaultModel;
  if (rawMeta.availableModels) metadata.availableModels = rawMeta.availableModels;
  if (rawMeta.lastError) metadata.lastError = rawMeta.lastError;
  if (rawMeta.lastTestedSummary) metadata.lastTestedSummary = rawMeta.lastTestedSummary;
  if (typeof rawMeta.oauthConnected === "boolean") metadata.oauthConnected = rawMeta.oauthConnected;
  if (rawMeta.oauthAccountEmail) metadata.oauthAccountEmail = rawMeta.oauthAccountEmail;
  if (rawMeta.rateLimitInfo) metadata.rateLimitInfo = rawMeta.rateLimitInfo;

  return {
    id: row.id,
    organizationId: row.organization_id,
    provider: row.provider as CredentialProviderSlug,
    category: row.category,
    credentialName: row.credential_name,
    connectionStatus: row.connection_status,
    lastTestedAt: row.last_tested_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    source: "database",
    metadata,
  };
}

function getDbClient(ctx: AuthenticatedWorkspaceContext) {
  return ctx.adminClient ?? ctx.userClient;
}

export async function listCredentials(
  ctx: AuthenticatedWorkspaceContext,
): Promise<SafeCredentialRecord[]> {
  const db = getDbClient(ctx);
  const { data, error } = await db
    .from("api_credentials")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: true });

  if (!error && data) {
    return (data as unknown as StoredCredentialRow[]).map(toSafeCredentialRecord);
  }
  if (error && !isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not load workspace credentials.");
  }

  const local = readLocalVault();
  return local.credentials
    .filter((c) => c.organization_id === ctx.organizationId)
    .map(toSafeCredentialRecord);
}

export async function getCredentialRowById(
  ctx: AuthenticatedWorkspaceContext,
  id: string,
): Promise<StoredCredentialRow | null> {
  const db = getDbClient(ctx);
  const { data, error } = await db
    .from("api_credentials")
    .select("*")
    .eq("id", id)
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();

  if (!error) {
    return (data as unknown as StoredCredentialRow | null) ?? null;
  }
  if (!isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not look up credential.");
  }

  const local = readLocalVault();
  return (
    local.credentials.find((c) => c.id === id && c.organization_id === ctx.organizationId) ?? null
  );
}

export async function getCredentialRowByProvider(
  organizationId: string,
  provider: CredentialProviderSlug,
  ctx?: AuthenticatedWorkspaceContext,
): Promise<StoredCredentialRow | null> {
  if (ctx) {
    const db = getDbClient(ctx);
    const { data, error } = await db
      .from("api_credentials")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("provider", provider)
      .maybeSingle();

    if (!error) {
      if (data) return data as unknown as StoredCredentialRow;
    } else if (!isSupabaseSchemaMissingError(error)) {
      throw new Error("Could not query provider credential.");
    }
  }

  const local = readLocalVault();
  return (
    local.credentials.find(
      (c) => c.organization_id === organizationId && c.provider === provider,
    ) ?? null
  );
}

export async function getDecryptedProviderSecrets(
  organizationId: string,
  provider: CredentialProviderSlug,
  ctx?: AuthenticatedWorkspaceContext,
): Promise<{ row: StoredCredentialRow; secrets: Record<string, string> } | null> {
  const row = await getCredentialRowByProvider(organizationId, provider, ctx);
  if (!row) return null;
  try {
    const secrets = decryptSecrets(row.encrypted_credentials);
    return { row, secrets };
  } catch {
    return null;
  }
}

export async function upsertCredential(
  ctx: AuthenticatedWorkspaceContext,
  input: {
    provider: CredentialProviderSlug;
    credentialName?: string;
    fields: Record<string, string>;
    defaultModel?: string;
    preserveOAuth?: boolean;
  },
): Promise<SafeCredentialRecord> {
  const def = getProviderDefinition(input.provider);
  if (!def) throw new Error(`Unsupported provider: ${input.provider}`);

  const existing = await getCredentialRowByProvider(ctx.organizationId, input.provider, ctx);
  let mergedSecrets: Record<string, string> = {};
  if (existing) {
    try {
      mergedSecrets = decryptSecrets(existing.encrypted_credentials);
    } catch {
      mergedSecrets = {};
    }
  }

  for (const field of def.fields) {
    const incoming = input.fields[field.key];
    if (incoming !== undefined) {
      const trimmed = incoming.trim();
      if (trimmed) {
        mergedSecrets[field.key] = trimmed;
      } else if (!field.secret) {
        delete mergedSecrets[field.key];
      }
    } else if (field.defaultValue && mergedSecrets[field.key] === undefined) {
      mergedSecrets[field.key] = field.defaultValue;
    }
  }

  for (const field of def.fields) {
    if (field.required && !mergedSecrets[field.key]?.trim()) {
      throw new Error(`${field.label} is required.`);
    }
  }

  const existingMeta = (existing?.credential_metadata ?? {}) as Partial<SafeCredentialMetadata>;
  const metadata = sanitizeMetadata(input.provider, mergedSecrets, {
    defaultModel: input.defaultModel ?? existingMeta.defaultModel ?? def.defaultModel,
    availableModels: existingMeta.availableModels,
    oauthConnected: existingMeta.oauthConnected,
    oauthAccountEmail: existingMeta.oauthAccountEmail,
  });

  const now = new Date().toISOString();
  const encrypted = encryptSecrets(mergedSecrets);
  const credentialName = (input.credentialName?.trim() || def.name).slice(0, 80);

  const nextStatus: ConnectionStatus =
    existing && input.preserveOAuth && existing.connection_status === "connected"
      ? "connected"
      : "not_configured";

  const db = getDbClient(ctx);
  const { data: upserted, error } = await db
    .from("api_credentials")
    .upsert(
      {
        ...(existing ? { id: existing.id } : {}),
        organization_id: ctx.organizationId,
        user_id: ctx.userId,
        provider: input.provider,
        category: def.category,
        credential_name: credentialName,
        encrypted_credentials: encrypted,
        credential_metadata: metadata as unknown as Json,
        connection_status: nextStatus,
        updated_at: now,
      },
      { onConflict: "organization_id,provider" },
    )
    .select("*")
    .single();

  if (!error && upserted) {
    return toSafeCredentialRecord(upserted as unknown as StoredCredentialRow);
  }
  if (error && !isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not save encrypted credential.");
  }

  return withFileLock(async () => {
    const local = readLocalVault();
    const idx = local.credentials.findIndex(
      (c) => c.organization_id === ctx.organizationId && c.provider === input.provider,
    );
    const row: StoredCredentialRow = {
      id: existing?.id ?? crypto.randomUUID(),
      organization_id: ctx.organizationId,
      user_id: ctx.userId,
      provider: input.provider,
      category: def.category,
      credential_name: credentialName,
      encrypted_credentials: encrypted,
      credential_metadata: metadata as unknown as Record<string, unknown>,
      connection_status: nextStatus,
      last_tested_at: existing?.last_tested_at ?? null,
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };
    if (idx >= 0) {
      local.credentials[idx] = row;
    } else {
      local.credentials.push(row);
    }
    writeLocalVault(local);
    return toSafeCredentialRecord(row);
  });
}

export async function updateCredentialSecretsAndMeta(
  ctx: AuthenticatedWorkspaceContext,
  id: string,
  patch: {
    credentialName?: string;
    fields?: Record<string, string>;
    extraSecrets?: Record<string, string | null>;
    defaultModel?: string;
    connectionStatus?: ConnectionStatus;
    lastTestedAt?: string | null;
    metadataPatch?: Partial<SafeCredentialMetadata>;
  },
): Promise<SafeCredentialRecord | null> {
  const existing = await getCredentialRowById(ctx, id);
  if (!existing) return null;

  const provider = existing.provider as CredentialProviderSlug;
  const def = getProviderDefinition(provider);
  const secrets = decryptSecrets(existing.encrypted_credentials);

  if (patch.fields && def) {
    for (const field of def.fields) {
      const val = patch.fields[field.key];
      if (val !== undefined) {
        const trimmed = val.trim();
        if (trimmed) {
          secrets[field.key] = trimmed;
        } else if (!field.secret) {
          delete secrets[field.key];
        }
      }
    }
  }
  if (patch.extraSecrets) {
    for (const [k, v] of Object.entries(patch.extraSecrets)) {
      if (v === null) {
        delete secrets[k];
      } else {
        secrets[k] = v;
      }
    }
  }

  const prevMeta = (existing.credential_metadata ?? {}) as Partial<SafeCredentialMetadata>;
  const mergedMeta = sanitizeMetadata(provider, secrets, {
    ...prevMeta,
    ...patch.metadataPatch,
    defaultModel: patch.defaultModel ?? patch.metadataPatch?.defaultModel ?? prevMeta.defaultModel,
  });

  const now = new Date().toISOString();
  const encrypted = encryptSecrets(secrets);
  const nextStatus = patch.connectionStatus ?? existing.connection_status;
  const nextName = patch.credentialName?.trim() || existing.credential_name;
  const nextLastTested =
    patch.lastTestedAt !== undefined ? patch.lastTestedAt : existing.last_tested_at;

  const db = getDbClient(ctx);
  const { data: updated, error } = await db
    .from("api_credentials")
    .update({
      credential_name: nextName,
      encrypted_credentials: encrypted,
      credential_metadata: mergedMeta as unknown as Json,
      connection_status: nextStatus,
      last_tested_at: nextLastTested,
      updated_at: now,
    })
    .eq("id", id)
    .eq("organization_id", ctx.organizationId)
    .select("*")
    .single();

  if (!error && updated) {
    return toSafeCredentialRecord(updated as unknown as StoredCredentialRow);
  }
  if (error && !isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not update credential.");
  }

  return withFileLock(async () => {
    const local = readLocalVault();
    const idx = local.credentials.findIndex(
      (c) => c.id === id && c.organization_id === ctx.organizationId,
    );
    if (idx === -1) return null;
    const row: StoredCredentialRow = {
      ...local.credentials[idx]!,
      credential_name: nextName,
      encrypted_credentials: encrypted,
      credential_metadata: mergedMeta as unknown as Record<string, unknown>,
      connection_status: nextStatus,
      last_tested_at: nextLastTested,
      updated_at: now,
    };
    local.credentials[idx] = row;
    writeLocalVault(local);
    return toSafeCredentialRecord(row);
  });
}

export async function deleteCredentialById(
  ctx: AuthenticatedWorkspaceContext,
  id: string,
): Promise<boolean> {
  const existing = await getCredentialRowById(ctx, id);
  if (!existing) return false;

  const db = getDbClient(ctx);
  const { error } = await db
    .from("api_credentials")
    .delete()
    .eq("id", id)
    .eq("organization_id", ctx.organizationId);

  if (!error) {
    return true;
  }
  if (!isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not delete credential.");
  }

  return withFileLock(async () => {
    const local = readLocalVault();
    const before = local.credentials.length;
    local.credentials = local.credentials.filter(
      (c) => !(c.id === id && c.organization_id === ctx.organizationId),
    );
    writeLocalVault(local);
    return local.credentials.length < before;
  });
}

export async function getAiPreferences(
  ctx: AuthenticatedWorkspaceContext,
): Promise<WorkspaceAiPreferences> {
  const db = getDbClient(ctx);
  const { data, error } = await db
    .from("workspace_ai_settings")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .maybeSingle();

  if (!error && data) {
    const row = data as unknown as StoredAiPrefRow;
    return {
      organizationId: row.organization_id,
      defaultProvider: isAiProviderSlug(row.default_provider) ? row.default_provider : "gemini",
      defaultModel: row.default_model || "google/gemini-4-hydrogen",
      updatedAt: row.updated_at,
    };
  }
  if (error && !isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not load AI preferences.");
  }

  const local = readLocalVault();
  const found = local.aiPreferences.find((p) => p.organization_id === ctx.organizationId);
  if (found) {
    return {
      organizationId: found.organization_id,
      defaultProvider: isAiProviderSlug(found.default_provider) ? found.default_provider : "gemini",
      defaultModel: found.default_model || "google/gemini-4-hydrogen",
      updatedAt: found.updated_at,
    };
  }

  return {
    organizationId: ctx.organizationId,
    defaultProvider: "gemini",
    defaultModel: "google/gemini-4-hydrogen",
    updatedAt: new Date().toISOString(),
  };
}

export async function setAiPreferences(
  ctx: AuthenticatedWorkspaceContext,
  input: { defaultProvider: AiProviderSlug; defaultModel: string },
): Promise<WorkspaceAiPreferences> {
  const now = new Date().toISOString();
  const db = getDbClient(ctx);
  const { data, error } = await db
    .from("workspace_ai_settings")
    .upsert(
      {
        organization_id: ctx.organizationId,
        default_provider: input.defaultProvider,
        default_model: input.defaultModel,
        updated_by: ctx.userId,
        updated_at: now,
      },
      { onConflict: "organization_id" },
    )
    .select("*")
    .single();

  if (!error && data) {
    const row = data as unknown as StoredAiPrefRow;
    return {
      organizationId: row.organization_id,
      defaultProvider: input.defaultProvider,
      defaultModel: row.default_model,
      updatedAt: row.updated_at,
    };
  }
  if (error && !isSupabaseSchemaMissingError(error)) {
    throw new Error("Could not save AI preferences.");
  }

  return withFileLock(async () => {
    const local = readLocalVault();
    const idx = local.aiPreferences.findIndex((p) => p.organization_id === ctx.organizationId);
    const row: StoredAiPrefRow = {
      id: idx >= 0 ? local.aiPreferences[idx]!.id : crypto.randomUUID(),
      organization_id: ctx.organizationId,
      default_provider: input.defaultProvider,
      default_model: input.defaultModel,
      updated_by: ctx.userId,
      created_at: idx >= 0 ? local.aiPreferences[idx]!.created_at : now,
      updated_at: now,
    };
    if (idx >= 0) local.aiPreferences[idx] = row;
    else local.aiPreferences.push(row);
    writeLocalVault(local);
    return {
      organizationId: row.organization_id,
      defaultProvider: input.defaultProvider,
      defaultModel: row.default_model,
      updatedAt: row.updated_at,
    };
  });
}

export async function recordAiUsage(entry: {
  organizationId: string;
  userId?: string | null;
  provider: string;
  model: string;
  operation: string;
  status: "success" | "error";
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  estimatedCostUsd?: number | null;
  usageSource: "provider_reported" | "estimated";
  rateLimitRemaining?: string | null;
  errorMessage?: string | null;
  ctx?: AuthenticatedWorkspaceContext;
}): Promise<void> {
  const now = new Date().toISOString();
  const row: StoredUsageLogRow = {
    id: crypto.randomUUID(),
    organization_id: entry.organizationId,
    user_id: entry.userId ?? null,
    provider: entry.provider,
    model: entry.model,
    operation: entry.operation,
    status: entry.status,
    prompt_tokens: entry.promptTokens ?? null,
    completion_tokens: entry.completionTokens ?? null,
    total_tokens: entry.totalTokens ?? null,
    estimated_cost_usd: entry.estimatedCostUsd ?? null,
    usage_source: entry.usageSource,
    rate_limit_remaining: entry.rateLimitRemaining ?? null,
    error_message: entry.errorMessage ? entry.errorMessage.slice(0, 300) : null,
    created_at: now,
  };

  if (entry.ctx) {
    const db = getDbClient(entry.ctx);
    const { error } = await db.from("ai_usage_logs").insert({
      organization_id: row.organization_id,
      user_id: row.user_id,
      provider: row.provider,
      model: row.model,
      operation: row.operation,
      status: row.status,
      prompt_tokens: row.prompt_tokens,
      completion_tokens: row.completion_tokens,
      total_tokens: row.total_tokens,
      estimated_cost_usd: row.estimated_cost_usd,
      usage_source: row.usage_source,
      rate_limit_remaining: row.rate_limit_remaining,
      error_message: row.error_message,
    });
    if (!error) return;
    if (!isSupabaseSchemaMissingError(error)) return;
  }

  await withFileLock(async () => {
    const local = readLocalVault();
    local.usageLogs.unshift(row);
    if (local.usageLogs.length > 500) {
      local.usageLogs = local.usageLogs.slice(0, 500);
    }
    writeLocalVault(local);
  });
}

export async function getUsageSummary(ctx: AuthenticatedWorkspaceContext): Promise<UsageSummary> {
  let rows: StoredUsageLogRow[] = [];
  const db = getDbClient(ctx);
  const { data, error } = await db
    .from("ai_usage_logs")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (!error && data) {
    rows = data as unknown as StoredUsageLogRow[];
  } else {
    const local = readLocalVault();
    rows = local.usageLogs.filter((r) => r.organization_id === ctx.organizationId).slice(0, 200);
  }

  const creds = await listCredentials(ctx);
  const credRateLimits = new Map(
    creds.map((c) => [c.provider as string, c.metadata.rateLimitInfo]),
  );

  let providerReportedTokens = 0;
  let estimatedTokens = 0;
  let estimatedCostUsd = 0;
  let failedRequests = 0;

  const byProviderMap = new Map<
    string,
    {
      requests: number;
      failed: number;
      tokens: number;
      hasReported: boolean;
      hasEstimated: boolean;
      lastRequestAt: string | null;
      rateLimitRemaining: string | null;
      rateLimitReset: string | null;
    }
  >();

  for (const r of rows) {
    if (r.status === "error") failedRequests++;
    const tokens = r.total_tokens ?? 0;
    if (r.usage_source === "provider_reported") providerReportedTokens += tokens;
    else estimatedTokens += tokens;
    estimatedCostUsd += Number(r.estimated_cost_usd ?? 0);

    const bucket = byProviderMap.get(r.provider) ?? {
      requests: 0,
      failed: 0,
      tokens: 0,
      hasReported: false,
      hasEstimated: false,
      lastRequestAt: null,
      rateLimitRemaining: credRateLimits.get(r.provider)?.remaining ?? null,
      rateLimitReset: credRateLimits.get(r.provider)?.reset ?? null,
    };
    bucket.requests += 1;
    if (r.status === "error") bucket.failed += 1;
    bucket.tokens += tokens;
    if (r.usage_source === "provider_reported") bucket.hasReported = true;
    else bucket.hasEstimated = true;
    if (!bucket.lastRequestAt) bucket.lastRequestAt = r.created_at;
    if (!bucket.rateLimitRemaining && r.rate_limit_remaining) {
      bucket.rateLimitRemaining = r.rate_limit_remaining;
    }
    byProviderMap.set(r.provider, bucket);
  }

  return {
    totalRequests: rows.length,
    failedRequests,
    providerReportedTokens,
    estimatedTokens,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
    lastApiRequestAt: rows[0]?.created_at ?? null,
    byProvider: Array.from(byProviderMap.entries()).map(([provider, b]) => ({
      provider,
      requests: b.requests,
      failed: b.failed,
      tokens: b.tokens,
      usageSource:
        b.hasReported && b.hasEstimated
          ? "mixed"
          : b.hasReported
            ? "provider_reported"
            : "estimated",
      lastRequestAt: b.lastRequestAt,
      rateLimitRemaining: b.rateLimitRemaining,
      rateLimitReset: b.rateLimitReset,
    })),
    recentLogs: rows.slice(0, 30).map((r) => ({
      id: r.id,
      provider: r.provider,
      model: r.model,
      operation: r.operation,
      status: r.status,
      totalTokens: r.total_tokens,
      estimatedCostUsd: r.estimated_cost_usd,
      usageSource: r.usage_source,
      rateLimitRemaining: r.rate_limit_remaining,
      errorMessage: r.error_message,
      createdAt: r.created_at,
    })),
  };
}

export async function saveOAuthTokensFromCallback(input: {
  organizationId: string;
  provider: "google_sheets" | "google_services";
  accessToken: string;
  refreshToken?: string;
  accountEmail?: string;
}): Promise<boolean> {
  const now = new Date().toISOString();
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  const url = process.env["SUPABASE_URL"]?.trim() || "https://sigyszwvtmngugkjzezb.supabase.co";

  if (serviceKey) {
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const admin = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: row } = await admin
        .from("api_credentials")
        .select("*")
        .eq("organization_id", input.organizationId)
        .eq("provider", input.provider)
        .maybeSingle();

      if (row) {
        const secrets = decryptSecrets(row.encrypted_credentials as string);
        secrets["accessToken"] = input.accessToken;
        if (input.refreshToken) secrets["refreshToken"] = input.refreshToken;
        const prevMeta = (row.credential_metadata ?? {}) as Partial<SafeCredentialMetadata>;
        const nextMeta = sanitizeMetadata(input.provider, secrets, {
          ...prevMeta,
          oauthConnected: true,
          oauthAccountEmail: input.accountEmail,
          lastTestedSummary: input.accountEmail
            ? `Connected Google OAuth as ${input.accountEmail}.`
            : "Connected via Google OAuth 2.0.",
        });
        await admin
          .from("api_credentials")
          .update({
            encrypted_credentials: encryptSecrets(secrets),
            credential_metadata: nextMeta as unknown as Json,
            connection_status: "connected",
            last_tested_at: now,
            updated_at: now,
          })
          .eq("id", row.id);
        return true;
      }
    } catch {
      // Fall through to local vault file
    }
  }

  return withFileLock(async () => {
    const local = readLocalVault();
    const row = local.credentials.find(
      (c) => c.organization_id === input.organizationId && c.provider === input.provider,
    );
    if (!row) return false;
    const secrets = decryptSecrets(row.encrypted_credentials);
    secrets["accessToken"] = input.accessToken;
    if (input.refreshToken) secrets["refreshToken"] = input.refreshToken;
    const prevMeta = (row.credential_metadata ?? {}) as Partial<SafeCredentialMetadata>;
    const nextMeta = sanitizeMetadata(input.provider, secrets, {
      ...prevMeta,
      oauthConnected: true,
      oauthAccountEmail: input.accountEmail,
      lastTestedSummary: input.accountEmail
        ? `Connected Google OAuth as ${input.accountEmail}.`
        : "Connected via Google OAuth 2.0.",
    });
    row.encrypted_credentials = encryptSecrets(secrets);
    row.credential_metadata = nextMeta as unknown as Record<string, unknown>;
    row.connection_status = "connected";
    row.last_tested_at = now;
    row.updated_at = now;
    writeLocalVault(local);
    return true;
  });
}
