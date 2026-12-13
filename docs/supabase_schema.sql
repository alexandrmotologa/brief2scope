-- Standalone Supabase migration script for brief2scope.
-- Run in Supabase SQL Editor or apply via Supabase MCP.
-- Required server env vars:
--   SUPABASE_URL, SUPABASE_API_KEY, BRIEF2SCOPE_SERVER_DB_SECRET

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS brief2scope_internal;
REVOKE ALL ON SCHEMA brief2scope_internal FROM PUBLIC;
GRANT USAGE ON SCHEMA brief2scope_internal TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS brief2scope_internal.app_config (
  key text PRIMARY KEY,
  secret_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON TABLE brief2scope_internal.app_config FROM PUBLIC, anon, authenticated;
ALTER TABLE brief2scope_internal.app_config ENABLE ROW LEVEL SECURITY;

-- Set server secret hash (lowercase hex SHA-256 of BRIEF2SCOPE_SERVER_DB_SECRET):
-- INSERT INTO brief2scope_internal.app_config (key, secret_hash)
-- VALUES ('server_secret', '<SHA256_HEX>')
-- ON CONFLICT (key) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, updated_at = now();

CREATE OR REPLACE FUNCTION brief2scope_internal.verify_server_secret()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  provided text;
  expected_hash text;
BEGIN
  provided := coalesce(current_setting('request.headers', true)::jsonb ->> 'x-brief2scope-server-secret', '');
  IF provided = '' THEN
    RETURN false;
  END IF;
  SELECT secret_hash INTO expected_hash
  FROM brief2scope_internal.app_config
  WHERE key = 'server_secret'
  LIMIT 1;
  IF expected_hash IS NULL THEN
    RETURN false;
  END IF;
  RETURN encode(extensions.digest(convert_to(provided, 'UTF8'), 'sha256'), 'hex') = expected_hash;
END;
$$;

REVOKE ALL ON FUNCTION brief2scope_internal.verify_server_secret() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION brief2scope_internal.verify_server_secret() TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.brief2scope_workspaces (
  id text PRIMARY KEY,
  version int NOT NULL DEFAULT 1,
  currency text NOT NULL DEFAULT 'EUR',
  active_proposal_id text,
  policy jsonb NOT NULL,
  rate_cards jsonb NOT NULL,
  metrics jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.brief2scope_proposals (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES public.brief2scope_workspaces(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  project_title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  brief_text text NOT NULL,
  currency text NOT NULL DEFAULT 'EUR',
  discount_percent numeric NOT NULL DEFAULT 0,
  include_buffer_in_price boolean NOT NULL DEFAULT true,
  sprint_weeks int NOT NULL DEFAULT 6,
  work_packages jsonb NOT NULL,
  ambiguities jsonb NOT NULL,
  assumptions jsonb NOT NULL,
  milestones jsonb NOT NULL,
  clarification_email text NOT NULL DEFAULT '',
  totals jsonb NOT NULL,
  status text NOT NULL DEFAULT 'DRAFT',
  analysis_source text NOT NULL DEFAULT 'deterministic',
  analysis_provider text NOT NULL DEFAULT 'deterministic',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.brief2scope_deals (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES public.brief2scope_workspaces(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  project_name text NOT NULL,
  weekly_hours numeric NOT NULL,
  start_week int NOT NULL DEFAULT 1,
  end_week int NOT NULL DEFAULT 4,
  status text NOT NULL DEFAULT 'ACTIVE',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.brief2scope_audit_log (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES public.brief2scope_workspaces(id) ON DELETE CASCADE,
  actor text NOT NULL,
  action text NOT NULL,
  target_id text NOT NULL DEFAULT '',
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.brief2scope_outbox (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES public.brief2scope_workspaces(id) ON DELETE CASCADE,
  channel text NOT NULL,
  recipient text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'QUEUED',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.brief2scope_rate_limits (
  ip text NOT NULL,
  window_start bigint NOT NULL,
  count int NOT NULL DEFAULT 1,
  PRIMARY KEY (ip, window_start)
);

ALTER TABLE public.brief2scope_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief2scope_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief2scope_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief2scope_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief2scope_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brief2scope_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS brief2scope_workspaces_policy ON public.brief2scope_workspaces;
CREATE POLICY brief2scope_workspaces_policy ON public.brief2scope_workspaces
  FOR ALL USING (brief2scope_internal.verify_server_secret())
  WITH CHECK (brief2scope_internal.verify_server_secret());

DROP POLICY IF EXISTS brief2scope_proposals_policy ON public.brief2scope_proposals;
CREATE POLICY brief2scope_proposals_policy ON public.brief2scope_proposals
  FOR ALL USING (brief2scope_internal.verify_server_secret())
  WITH CHECK (brief2scope_internal.verify_server_secret());

DROP POLICY IF EXISTS brief2scope_deals_policy ON public.brief2scope_deals;
CREATE POLICY brief2scope_deals_policy ON public.brief2scope_deals
  FOR ALL USING (brief2scope_internal.verify_server_secret())
  WITH CHECK (brief2scope_internal.verify_server_secret());

DROP POLICY IF EXISTS brief2scope_audit_log_policy ON public.brief2scope_audit_log;
CREATE POLICY brief2scope_audit_log_policy ON public.brief2scope_audit_log
  FOR ALL USING (brief2scope_internal.verify_server_secret())
  WITH CHECK (brief2scope_internal.verify_server_secret());

DROP POLICY IF EXISTS brief2scope_outbox_policy ON public.brief2scope_outbox;
CREATE POLICY brief2scope_outbox_policy ON public.brief2scope_outbox
  FOR ALL USING (brief2scope_internal.verify_server_secret())
  WITH CHECK (brief2scope_internal.verify_server_secret());

DROP POLICY IF EXISTS brief2scope_rate_limits_policy ON public.brief2scope_rate_limits;
CREATE POLICY brief2scope_rate_limits_policy ON public.brief2scope_rate_limits
  FOR ALL USING (brief2scope_internal.verify_server_secret())
  WITH CHECK (brief2scope_internal.verify_server_secret());
