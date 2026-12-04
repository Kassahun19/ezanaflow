import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { CredentialsManager } from "@/components/settings/credentials-manager";
import { workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/settings/integrations")({
  head: () => ({
    meta: [
      { title: "Integration Credentials — EzanaFlow" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: IntegrationSettingsPage,
});

function IntegrationSettingsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Integration Credentials</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage Telegram bots, Google OAuth 2.0 apps, SMTP mail servers, and Webhook signing
          secrets.
        </p>
      </div>
      <CredentialsManager organizationId={data.organization.id} sectionFilter="integration" />
    </div>
  );
}
