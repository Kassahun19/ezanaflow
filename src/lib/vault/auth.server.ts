import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

const DEFAULT_SUPABASE_URL = "https://sigyszwvtmngugkjzezb.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Oks5LuGhUFNbavSYk0-X7A_Tg9kvhIH";

export type OrgRole = Database["public"]["Enums"]["org_role"];

export type AuthenticatedWorkspaceContext = {
  userId: string;
  email: string;
  organizationId: string;
  organizationName: string;
  plan: string;
  role: OrgRole;
  userClient: SupabaseClient<Database>;
  adminClient: SupabaseClient<Database> | null;
};

function getSupabaseUrl(): string {
  return (
    process.env["SUPABASE_URL"]?.trim() ||
    process.env["VITE_SUPABASE_URL"]?.trim() ||
    DEFAULT_SUPABASE_URL
  );
}

function getSupabasePublicKey(): string {
  return (
    process.env["SUPABASE_ANON_KEY"]?.trim() ||
    process.env["SUPABASE_PUBLISHABLE_KEY"]?.trim() ||
    process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]?.trim() ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY
  );
}

function createAdminSupabaseClient(): SupabaseClient<Database> | null {
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!serviceKey) return null;
  return createClient<Database>(getSupabaseUrl(), serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get("authorization") ?? request.headers.get("Authorization");
  if (!auth) return null;
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return match?.[1]?.trim() || null;
}

export function canReadCredentials(role: OrgRole): boolean {
  return role === "owner" || role === "admin" || role === "developer" || role === "editor";
}

export function canManageCredentials(role: OrgRole): boolean {
  return role === "owner" || role === "admin" || role === "developer";
}

export function canReadUsage(role: OrgRole): boolean {
  return (
    role === "owner" ||
    role === "admin" ||
    role === "developer" ||
    role === "editor" ||
    role === "billing_manager"
  );
}

export class VaultAuthError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "VaultAuthError";
  }
}

export async function authenticateWorkspaceRequest(
  request: Request,
  requestedOrgId?: string | null,
): Promise<AuthenticatedWorkspaceContext> {
  const token = extractBearerToken(request);
  if (!token) {
    throw new VaultAuthError(401, "Authentication required. Please sign in again.");
  }

  return authenticateWorkspaceToken(token, requestedOrgId);
}

export async function authenticateWorkspaceToken(
  token: string,
  requestedOrgId?: string | null,
): Promise<AuthenticatedWorkspaceContext> {
  const url = getSupabaseUrl();
  const pubKey = getSupabasePublicKey();

  const userClient = createClient<Database>(url, pubKey, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  if (userErr || !userData.user) {
    throw new VaultAuthError(401, "Your session expired or is invalid. Please sign in again.");
  }

  let query = userClient
    .from("organization_members")
    .select("role, organization_id, organizations(id, name, plan)")
    .eq("user_id", userData.user.id);

  if (requestedOrgId) {
    query = query.eq("organization_id", requestedOrgId);
  } else {
    query = query.order("created_at", { ascending: true }).limit(1);
  }

  const { data: member, error: memberErr } = await query.maybeSingle();
  if (memberErr) {
    throw new VaultAuthError(403, "Unable to verify workspace membership.");
  }
  if (!member || !member.organizations) {
    throw new VaultAuthError(403, "You do not have access to this workspace.");
  }

  return {
    userId: userData.user.id,
    email: userData.user.email ?? "",
    organizationId: member.organizations.id,
    organizationName: member.organizations.name,
    plan: member.organizations.plan,
    role: member.role,
    userClient,
    adminClient: createAdminSupabaseClient(),
  };
}
