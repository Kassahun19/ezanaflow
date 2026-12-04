import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import {
  AGENT_MODELS,
  DEFAULT_AGENT_MODEL,
  formatQualifiedModelId,
  inferProviderFromModelId,
  type ConnectedModelId,
} from "./agent-models";
import { workspaceAiPreferencesQuery, workspaceCredentialsQuery } from "./credentials-client";
import {
  AI_PROVIDER_DEFINITIONS,
  isAiProviderSlug,
  type AiProviderSlug,
  type SafeCredentialRecord,
} from "./credentials-registry";

export type WorkspaceAiAvailability = {
  isWorkspaceScoped: boolean;
  isLoading: boolean;
  organizationId: string | undefined;
  configuredProviders: Set<AiProviderSlug>;
  connectedProviders: Set<AiProviderSlug>;
  geminiConfigured: boolean;
  defaultModel: ConnectedModelId;
  dynamicModelsByProvider: Partial<Record<AiProviderSlug, string[]>>;
  credentialsByProvider: Partial<Record<AiProviderSlug, SafeCredentialRecord>>;
  canSelectModel: (modelId: string) => boolean;
  validateBeforeRun: (modelId: string) => string | null;
};

export function useWorkspaceAiConfig(explicitOrgId?: string): WorkspaceAiAvailability {
  const [discoveredOrgId, setDiscoveredOrgId] = useState<string | undefined>(explicitOrgId);

  useEffect(() => {
    if (explicitOrgId) {
      setDiscoveredOrgId(explicitOrgId);
      return;
    }
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted || !data.user) return;
      supabase
        .from("organization_members")
        .select("organization_id")
        .eq("user_id", data.user.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle()
        .then(({ data: member }) => {
          if (mounted && member?.organization_id) {
            setDiscoveredOrgId(member.organization_id);
          }
        });
    });
    return () => {
      mounted = false;
    };
  }, [explicitOrgId]);

  const orgId = explicitOrgId ?? discoveredOrgId;

  const credsQuery = useQuery({
    ...workspaceCredentialsQuery(orgId),
    enabled: Boolean(orgId),
    retry: false,
  });

  const prefsQuery = useQuery({
    ...workspaceAiPreferencesQuery(orgId),
    enabled: Boolean(orgId),
    retry: false,
  });

  return useMemo(() => {
    if (!orgId) {
      return {
        isWorkspaceScoped: false,
        isLoading: false,
        organizationId: undefined,
        configuredProviders: new Set<AiProviderSlug>(["gemini", "openai"]),
        connectedProviders: new Set<AiProviderSlug>(),
        geminiConfigured: true,
        defaultModel: DEFAULT_AGENT_MODEL,
        dynamicModelsByProvider: {},
        credentialsByProvider: {},
        canSelectModel: () => true,
        validateBeforeRun: () => null,
      };
    }

    const credentials = credsQuery.data?.credentials ?? [];
    const envFallbacks = credsQuery.data?.envFallbackProviders;
    const credsByProvider: Partial<Record<AiProviderSlug, SafeCredentialRecord>> = {};
    const configuredProviders = new Set<AiProviderSlug>();
    const connectedProviders = new Set<AiProviderSlug>();
    const dynamicModelsByProvider: Partial<Record<AiProviderSlug, string[]>> = {};

    for (const def of AI_PROVIDER_DEFINITIONS) {
      if (!isAiProviderSlug(def.slug)) continue;
      const slug: AiProviderSlug = def.slug;
      const cred = credentials.find((c) => c.provider === slug);
      if (cred) {
        credsByProvider[slug] = cred;
        if (cred.connectionStatus === "connected") {
          connectedProviders.add(slug);
          configuredProviders.add(slug);
        }
        if (cred.metadata.availableModels?.length) {
          dynamicModelsByProvider[slug] = cred.metadata.availableModels.map((m) =>
            formatQualifiedModelId(slug, m),
          );
        }
      } else if (envFallbacks?.[slug]) {
        configuredProviders.add(slug);
      }
    }

    const geminiConfigured = configuredProviders.has("gemini");

    let preferredModel = prefsQuery.data?.preferences.defaultModel ?? DEFAULT_AGENT_MODEL;
    const preferredProvider = inferProviderFromModelId(preferredModel);
    if (!configuredProviders.has(preferredProvider)) {
      const firstConfigured = AI_PROVIDER_DEFINITIONS.find(
        (d) => isAiProviderSlug(d.slug) && configuredProviders.has(d.slug),
      );
      if (firstConfigured && isAiProviderSlug(firstConfigured.slug)) {
        const slug: AiProviderSlug = firstConfigured.slug;
        const dynamicList = dynamicModelsByProvider[slug];
        const dynamicFirst = dynamicList?.[0];
        const staticFirst = AGENT_MODELS.find((m) => m.provider === slug)?.id;
        preferredModel =
          dynamicFirst ??
          staticFirst ??
          formatQualifiedModelId(slug, firstConfigured.defaultModel ?? "gemini-4-hydrogen");
      }
    }

    return {
      isWorkspaceScoped: true,
      isLoading: credsQuery.isLoading || prefsQuery.isLoading,
      organizationId: orgId,
      configuredProviders,
      connectedProviders,
      geminiConfigured,
      defaultModel: preferredModel,
      dynamicModelsByProvider,
      credentialsByProvider: credsByProvider,
      canSelectModel: (modelId: string) => {
        const p = inferProviderFromModelId(modelId);
        return configuredProviders.has(p);
      },
      validateBeforeRun: (modelId: string) => {
        if (credsQuery.isLoading) return null;
        const p = inferProviderFromModelId(modelId);
        const cred = credsByProvider[p];
        const def = AI_PROVIDER_DEFINITIONS.find((d) => d.slug === p);
        const name = def?.name ?? p;
        if (cred) {
          if (cred.connectionStatus === "connection_failed") {
            return `${name} connection failed. Test or update your API key in Settings → API Keys & Secrets → ${name}.`;
          }
          if (cred.connectionStatus === "expired") {
            return `${name} credentials expired. Re-verify in Settings → API Keys & Secrets → ${name}.`;
          }
          if (cred.connectionStatus === "not_configured") {
            return `${name} API key is saved but not yet verified. Click "Test Connection" in Settings → API Keys & Secrets → ${name}.`;
          }
          return null;
        }
        if (!configuredProviders.has(p)) {
          return `${name} is not configured. Add and test your ${name} API key in Settings → API Keys & Secrets → ${name}.`;
        }
        return null;
      },
    };
  }, [orgId, credsQuery.data, credsQuery.isLoading, prefsQuery.data, prefsQuery.isLoading]);
}
