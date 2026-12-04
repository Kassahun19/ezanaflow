import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Reads run in the browser as the signed-in user; row-level security limits them to the
// person's own workspaces and, for chats, to their own messages.
const AGENT_COLUMNS =
  "id, organization_id, name, description, instructions, greeting, model, status, updated_at";

export const agentsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["agents", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select(AGENT_COLUMNS)
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const agentQuery = (agentId: string) =>
  queryOptions({
    queryKey: ["agent", agentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents")
        .select(AGENT_COLUMNS)
        .eq("id", agentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const agentMessagesQuery = (agentId: string) =>
  queryOptions({
    queryKey: ["agent-messages", agentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_messages")
        .select("id, role, content, created_at")
        .eq("agent_id", agentId)
        .is("hidden_at", null)
        .order("created_at")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
