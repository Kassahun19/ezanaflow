CREATE TABLE IF NOT EXISTS public.api_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 64),
  category text NOT NULL CHECK (category IN ('ai_provider', 'integration')),
  credential_name text NOT NULL CHECK (char_length(credential_name) BETWEEN 1 AND 120),
  encrypted_credentials text NOT NULL,
  credential_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  connection_status text NOT NULL DEFAULT 'not_configured'
    CHECK (connection_status IN ('connected', 'not_configured', 'connection_failed', 'testing', 'expired')),
  last_tested_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, provider)
);

CREATE INDEX IF NOT EXISTS api_credentials_org_idx ON public.api_credentials (organization_id, category, provider);

GRANT SELECT ON public.api_credentials TO authenticated;
GRANT ALL ON public.api_credentials TO service_role;
ALTER TABLE public.api_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read masked credential metadata of their workspace"
  ON public.api_credentials FOR SELECT TO authenticated
  USING (private.is_org_member(organization_id, auth.uid()));

CREATE POLICY "Workspace admins and developers insert credentials"
  ON public.api_credentials FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[])
  );

CREATE POLICY "Workspace admins and developers update credentials"
  ON public.api_credentials FOR UPDATE TO authenticated
  USING (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[]))
  WITH CHECK (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[]));

CREATE POLICY "Workspace admins and developers delete credentials"
  ON public.api_credentials FOR DELETE TO authenticated
  USING (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[]));

CREATE TRIGGER api_credentials_touch
  BEFORE UPDATE ON public.api_credentials
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.workspace_ai_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE CASCADE,
  default_provider text NOT NULL DEFAULT 'gemini' CHECK (char_length(default_provider) BETWEEN 1 AND 64),
  default_model text NOT NULL DEFAULT 'google/gemini-4-hydrogen' CHECK (char_length(default_model) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.workspace_ai_settings TO authenticated;
GRANT ALL ON public.workspace_ai_settings TO service_role;
ALTER TABLE public.workspace_ai_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read workspace AI preferences"
  ON public.workspace_ai_settings FOR SELECT TO authenticated
  USING (private.is_org_member(organization_id, auth.uid()));

CREATE POLICY "Workspace admins and developers write AI preferences"
  ON public.workspace_ai_settings FOR INSERT TO authenticated
  WITH CHECK (
    private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[])
  );

CREATE POLICY "Workspace admins and developers update AI preferences"
  ON public.workspace_ai_settings FOR UPDATE TO authenticated
  USING (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[]))
  WITH CHECK (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer']::public.org_role[]));

CREATE TRIGGER workspace_ai_settings_touch
  BEFORE UPDATE ON public.workspace_ai_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid,
  provider text NOT NULL,
  model text NOT NULL,
  operation text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'error')),
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  estimated_cost_usd numeric(12, 6),
  usage_source text NOT NULL DEFAULT 'estimated' CHECK (usage_source IN ('provider_reported', 'estimated')),
  rate_limit_remaining text,
  rate_limit_reset text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_usage_logs_org_time_idx ON public.ai_usage_logs (organization_id, created_at DESC);

GRANT SELECT ON public.ai_usage_logs TO authenticated;
GRANT ALL ON public.ai_usage_logs TO service_role;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read workspace AI usage logs"
  ON public.ai_usage_logs FOR SELECT TO authenticated
  USING (private.is_org_member(organization_id, auth.uid()));
