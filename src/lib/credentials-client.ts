import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { ProviderStatusMap } from "./agent-models";
import type {
  AiProviderSlug,
  ConnectionStatus,
  CredentialProviderSlug,
  SafeCredentialRecord,
  UsageSummary,
  WorkspaceAiPreferences,
} from "./credentials-registry";

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
      ...(init.headers ?? {}),
    },
  });
  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error || `Request failed (${res.status}).`);
  }
  return payload;
}

export type CredentialsResponse = {
  organizationId: string;
  role: string;
  canManage: boolean;
  credentials: SafeCredentialRecord[];
  envFallbackProviders: ProviderStatusMap;
};

export function fetchWorkspaceCredentials(organizationId?: string): Promise<CredentialsResponse> {
  const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
  return apiJson<CredentialsResponse>(`/api/settings/credentials${qs}`);
}

export function workspaceCredentialsQuery(organizationId?: string) {
  return queryOptions({
    queryKey: ["workspace-credentials", organizationId ?? "default"],
    queryFn: () => fetchWorkspaceCredentials(organizationId),
    staleTime: 15_000,
  });
}

export function saveWorkspaceCredential(input: {
  organizationId?: string;
  provider: CredentialProviderSlug;
  credentialName?: string;
  defaultModel?: string;
  fields: Record<string, string>;
}): Promise<{ credential: SafeCredentialRecord }> {
  return apiJson("/api/settings/credentials", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateWorkspaceCredential(
  id: string,
  input: {
    organizationId?: string;
    credentialName?: string;
    defaultModel?: string;
    fields?: Record<string, string>;
  },
): Promise<{ credential: SafeCredentialRecord }> {
  return apiJson(`/api/settings/credentials/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteWorkspaceCredential(
  id: string,
  organizationId?: string,
): Promise<{ deleted: boolean }> {
  const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
  return apiJson(`/api/settings/credentials/${encodeURIComponent(id)}${qs}`, {
    method: "DELETE",
  });
}

export function testWorkspaceCredential(
  id: string,
  organizationId?: string,
): Promise<{
  credential: SafeCredentialRecord;
  testResult: {
    ok: boolean;
    status: ConnectionStatus;
    summary: string;
    testedAt: string;
    availableModels: string[];
  };
}> {
  const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
  return apiJson(`/api/settings/credentials/${encodeURIComponent(id)}/test${qs}`, {
    method: "POST",
    body: "{}",
  });
}

export function fetchWorkspaceAiPreferences(
  organizationId?: string,
): Promise<{ preferences: WorkspaceAiPreferences }> {
  const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
  return apiJson(`/api/settings/ai-preferences${qs}`);
}

export function workspaceAiPreferencesQuery(organizationId?: string) {
  return queryOptions({
    queryKey: ["workspace-ai-preferences", organizationId ?? "default"],
    queryFn: () => fetchWorkspaceAiPreferences(organizationId),
    staleTime: 15_000,
  });
}

export function saveWorkspaceAiPreferences(input: {
  organizationId?: string;
  defaultProvider: AiProviderSlug;
  defaultModel: string;
}): Promise<{ preferences: WorkspaceAiPreferences }> {
  return apiJson("/api/settings/ai-preferences", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function fetchWorkspaceUsage(organizationId?: string): Promise<{ usage: UsageSummary }> {
  const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
  return apiJson(`/api/settings/usage${qs}`);
}

export function workspaceUsageQuery(organizationId?: string) {
  return queryOptions({
    queryKey: ["workspace-usage", organizationId ?? "default"],
    queryFn: () => fetchWorkspaceUsage(organizationId),
    staleTime: 15_000,
  });
}

export function startGoogleOAuth(input: {
  organizationId?: string;
  provider: "google_sheets" | "google_services";
  returnTo?: string;
}): Promise<{ authUrl: string }> {
  return apiJson("/api/settings/oauth/google/start", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function disconnectGoogleOAuth(input: {
  organizationId?: string;
  provider: "google_sheets" | "google_services";
}): Promise<{ credential: SafeCredentialRecord }> {
  return apiJson("/api/settings/oauth/google/disconnect", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
