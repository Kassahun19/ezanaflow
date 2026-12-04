import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Reads run in the browser as the signed-in user, so row-level security scopes them
// to the workspaces that user belongs to.
export const workspaceQuery = queryOptions({
  queryKey: ["workspace"],
  queryFn: async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("You are signed out.");
    const user = auth.user;

    const [membership, profile] = await Promise.all([
      supabase
        .from("organization_members")
        .select("role, organizations(id, name, plan, created_at)")
        .eq("user_id", user.id)
        .order("created_at")
        .limit(1)
        .maybeSingle(),
      supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    ]);
    if (membership.error) throw membership.error;
    if (profile.error) throw profile.error;
    const organization = membership.data?.organizations;
    if (!membership.data || !organization)
      throw new Error("No workspace was found for this account.");

    const members = await supabase
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization.id);
    if (members.error) throw members.error;

    return {
      userId: user.id,
      email: user.email ?? "",
      fullName: profile.data?.full_name ?? "",
      role: membership.data.role,
      organization,
      memberCount: members.count ?? 0,
    };
  },
});

export const ROLE_LABELS = {
  owner: "Owner",
  admin: "Admin",
  developer: "Developer",
  editor: "Editor",
  viewer: "Viewer",
  billing_manager: "Billing manager",
} as const;

export function canManageWorkspace(role: keyof typeof ROLE_LABELS): boolean {
  return role === "owner" || role === "admin";
}
