import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { WorkflowStudio } from "@/components/studio/workflow-studio";
import { workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/workflows")({
  head: () => ({
    meta: [{ title: "Workflows — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardWorkflowsPage,
});

function DashboardWorkflowsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  return (
    <>
      <p className="eyebrow text-primary">Workflow Studio</p>
      <h1 className="mt-2 text-3xl font-semibold">Visual automations</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Draw workflows node-by-node or generate entire n8n-compatible graphs with your configured AI
        providers.
      </p>
      <WorkflowStudio organizationId={data.organization.id} showCreditPrompt={false} />
    </>
  );
}
