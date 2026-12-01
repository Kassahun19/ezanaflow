import { queryOptions, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

// Client-side view of who is signed in, for session-aware controls on public pages.
// The root auth listener keeps it fresh; protected pages rely on the route gate instead.
export const authUserQuery = queryOptions({
  queryKey: ["auth-user"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    return user ? { id: user.id, email: user.email ?? "" } : null;
  },
  staleTime: Infinity,
});

export function useAuthUser() {
  return useQuery(authUserQuery).data ?? null;
}
