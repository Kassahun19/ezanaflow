import { createFileRoute } from "@tanstack/react-router";

import { WorkflowStudio } from "@/components/studio/workflow-studio";

export const Route = createFileRoute("/_authenticated/dashboard/workflows")({
  head: () => ({ meta: [{ title: "Workflows — EzanaFlow" }, { name: "robots", content: "noindex" }] }),
  component: DashboardWorkflowsPage,
});

function DashboardWorkflowsPage() {
  return (
    <>
      <p className="eyebrow text-primary">Workflow Studio</p>
      <h1 className="mt-2 text-3xl font-semibold">Visual automations</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Draw workflows node-by-node or generate entire n8n-compatible graphs with AI.
      </p>
      <WorkflowStudio showCreditPrompt={false} />
    </>
  );
}
