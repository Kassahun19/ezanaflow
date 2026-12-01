import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { canManageWorkspace, workspaceQuery } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/dashboard/settings")({
  head: () => ({ meta: [{ title: "Settings — EzanaFlow" }, { name: "robots", content: "noindex" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data } = useSuspenseQuery(workspaceQuery);
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(data.fullName);
  const [workspaceName, setWorkspaceName] = useState(data.organization.name);
  const canManage = canManageWorkspace(data.role);

  const saveProfile = useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from("profiles").update({ full_name: name }).eq("id", data.userId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: workspaceQuery.queryKey });
      toast.success("Your profile was saved.");
    },
    onError: () => toast.error("We couldn't save your profile. Please try again."),
  });

  const saveWorkspace = useMutation({
    mutationFn: async (name: string) => {
      const { data: rows, error } = await supabase
        .from("organizations")
        .update({ name })
        .eq("id", data.organization.id)
        .select("id");
      if (error) throw error;
      if (rows.length === 0) throw new Error("Not allowed");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: workspaceQuery.queryKey });
      toast.success("The workspace name was saved.");
    },
    onError: () => toast.error("We couldn't rename the workspace. Please try again."),
  });

  function submitProfile(event: FormEvent) {
    event.preventDefault();
    const name = fullName.trim();
    if (name) saveProfile.mutate(name);
  }

  function submitWorkspace(event: FormEvent) {
    event.preventDefault();
    const name = workspaceName.trim();
    if (name) saveWorkspace.mutate(name);
  }

  return (
    <>
      <p className="eyebrow text-primary">Settings</p>
      <h1 className="mt-2 text-3xl font-semibold">Profile and workspace</h1>

      <form onSubmit={submitProfile} className="mt-8 max-w-xl rounded-2xl border border-border bg-card p-6 shadow-soft">
        <h2 className="text-lg font-semibold">Your profile</h2>
        <div className="mt-4 grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="profileEmail">Email</Label>
            <Input id="profileEmail" value={data.email} readOnly disabled />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="profileName">Full name</Label>
            <Input
              id="profileName"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
        </div>
        <Button type="submit" className="mt-5" disabled={saveProfile.isPending}>
          {saveProfile.isPending ? "Saving…" : "Save profile"}
        </Button>
      </form>

      <form onSubmit={submitWorkspace} className="mt-6 max-w-xl rounded-2xl border border-border bg-card p-6 shadow-soft">
        <h2 className="text-lg font-semibold">Workspace</h2>
        <div className="mt-4 grid gap-1.5">
          <Label htmlFor="workspaceName">Workspace name</Label>
          <Input
            id="workspaceName"
            required
            maxLength={80}
            disabled={!canManage}
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
          />
          {canManage ? null : (
            <p className="text-xs text-muted-foreground">Only owners and admins can rename the workspace.</p>
          )}
        </div>
        {canManage ? (
          <Button type="submit" className="mt-5" disabled={saveWorkspace.isPending}>
            {saveWorkspace.isPending ? "Saving…" : "Save workspace"}
          </Button>
        ) : null}
      </form>
    </>
  );
}
