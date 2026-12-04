import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/settings/api-keys")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard/settings/api-keys" });
  },
  component: () => null,
});
