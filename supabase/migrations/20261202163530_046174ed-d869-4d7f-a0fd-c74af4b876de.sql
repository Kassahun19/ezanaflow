CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;
ALTER FUNCTION public.is_org_member(uuid, uuid) SET SCHEMA private;
ALTER FUNCTION public.has_org_role(uuid, uuid, public.org_role[]) SET SCHEMA private;