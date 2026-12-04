import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { IntegrationsStudio } from "@/components/studio/integrations-studio";
import { workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/integrations")({
  head: () => ({
    meta: [{ title: "Integrations — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardIntegrationsPage,
});

function DashboardIntegrationsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  return (
    <>
      <p className="eyebrow text-primary">Integrations</p>
      <h1 className="mt-2 text-3xl font-semibold">Service connectors and APIs</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Generate and test Telegram, Google Workspace, Chapa, and custom REST connectors.
      </p>
      <IntegrationsStudio organizationId={data.organization.id} showCreditPrompt={false} />
    </>
  );
}
