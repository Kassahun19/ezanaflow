import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { CredentialsManager } from "@/components/settings/credentials-manager";
import { workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/settings/api-keys")({
  head: () => ({
    meta: [{ title: "API Keys & Secrets — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: ApiKeysSettingsPage,
});

function ApiKeysSettingsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">API Keys &amp; Secrets</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure and verify AI model API keys (Google Gemini, OpenAI, Anthropic Claude, Groq,
          OpenRouter) and third-party integration secrets for {data.organization.name}.
        </p>
      </div>
      <CredentialsManager organizationId={data.organization.id} sectionFilter="all" />
    </div>
  );
}
