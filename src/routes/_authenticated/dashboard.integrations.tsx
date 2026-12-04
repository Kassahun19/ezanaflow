import { createFileRoute } from "@tanstack/react-router";

import { IntegrationsStudio } from "@/components/studio/integrations-studio";

export const Route = createFileRoute("/_authenticated/dashboard/integrations")({
  head: () => ({ meta: [{ title: "Integrations — EzanaFlow" }, { name: "robots", content: "noindex" }] }),
  component: DashboardIntegrationsPage,
});

function DashboardIntegrationsPage() {
  return (
    <>
      <p className="eyebrow text-primary">Integrations</p>
      <h1 className="mt-2 text-3xl font-semibold">Service connectors and APIs</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Generate and test Telegram, Google Workspace, Chapa, and custom REST connectors.
      </p>
      <IntegrationsStudio showCreditPrompt={false} />
    </>
  );
}
