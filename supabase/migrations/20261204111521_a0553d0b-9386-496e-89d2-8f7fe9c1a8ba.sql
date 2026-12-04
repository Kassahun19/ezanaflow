CREATE TABLE public.agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
  instructions text NOT NULL CHECK (char_length(instructions) BETWEEN 1 AND 8000),
  greeting text NOT NULL DEFAULT '' CHECK (char_length(greeting) <= 500),
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agents_organization_id_idx ON public.agents (organization_id, created_at);
GRANT SELECT, DELETE ON public.agents TO authenticated;
GRANT INSERT (organization_id, created_by, name, description, instructions, greeting, model) ON public.agents TO authenticated;
GRANT UPDATE (name, description, instructions, greeting, model) ON public.agents TO authenticated;
GRANT ALL ON public.agents TO service_role;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read agents of their organizations" ON public.agents FOR SELECT TO authenticated
  USING (private.is_org_member(organization_id, auth.uid()));
CREATE POLICY "Builders create agents" ON public.agents FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer', 'editor']::public.org_role[])
  );
CREATE POLICY "Builders edit agents" ON public.agents FOR UPDATE TO authenticated
  USING (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer', 'editor']::public.org_role[]))
  WITH CHECK (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer', 'editor']::public.org_role[]));
CREATE POLICY "Builders delete agents" ON public.agents FOR DELETE TO authenticated
  USING (private.has_org_role(organization_id, auth.uid(), ARRAY['owner', 'admin', 'developer', 'editor']::public.org_role[]));

CREATE TRIGGER agents_touch BEFORE UPDATE ON public.agents FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.agent_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 40000),
  model text,
  hidden_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_messages_thread_idx ON public.agent_messages (agent_id, user_id, created_at);
CREATE INDEX agent_messages_org_day_idx ON public.agent_messages (organization_id, created_at);
GRANT SELECT ON public.agent_messages TO authenticated;
GRANT ALL ON public.agent_messages TO service_role;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "People read their own agent chats" ON public.agent_messages FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND private.is_org_member(organization_id, auth.uid()));