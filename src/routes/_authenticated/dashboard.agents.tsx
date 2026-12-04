import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { AgentBuilder } from "@/components/studio/agent-builder";
import { workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/agents")({
  head: () => ({
    meta: [{ title: "AI Agents — EzanaFlow" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardAgentsPage,
});

function DashboardAgentsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  return (
    <>
      <p className="eyebrow text-primary">AI Agent Builder</p>
      <h1 className="mt-2 text-3xl font-semibold">Build and test AI agents</h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        Create agents manually or auto-generate them with Free and Paid Google Gemini and OpenAI
        ChatGPT models.
      </p>
      <AgentBuilder
        organizationId={data.organization.id}
        userId={data.userId}
        showCreditPrompt={false}
      />
    </>
  );
}
