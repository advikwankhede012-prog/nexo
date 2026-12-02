/*
# NovaGPT — multi-provider AI routing and admin telemetry

1. Modified Tables
- `profiles.role`: adds `user`/`admin` authorization state, defaulting every existing and new profile to `user`.
- Existing `profiles`, `chats`, and `messages` grants are narrowed so browser users can only edit user-owned content fields; ownership, subscription, audit, and provider fields cannot be forged from the browser.

2. New Tables
- `ai_request_logs`: one server-created record per AI routing attempt.
  - id: unique request-attempt identifier.
  - request_id: groups retries for one user request.
  - user_id: authenticated requester, nullable if the account is later removed.
  - provider/model: provider selected for the successful attempt or failed attempt.
  - status: success or failure.
  - latency_ms: measured provider request duration.
  - input_tokens/output_tokens: usage returned by the provider when available.
  - estimated_cost_usd: server-calculated estimate from provider usage.
  - error_code: internal failure category, visible only to administrators.
  - created_at: request timestamp.

3. Security
- RLS enabled on `ai_request_logs`.
- Only administrators can read telemetry through authenticated access; only the server role can insert logs.
- Browser users cannot write provider, cost, usage, error, or ownership fields.
- Anonymous access is revoked from existing application tables because NovaGPT requires sign-in.

4. Important Notes
- The router can add future providers without changing this table.
- Health metrics are calculated from recent server-created logs, avoiding mutable in-memory state.
- No provider API key or raw provider error is stored in the database.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('user', 'admin'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.ai_request_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  provider text NOT NULL,
  model text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'failure')),
  latency_ms integer NOT NULL CHECK (latency_ms >= 0),
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  estimated_cost_usd numeric(14, 8) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_request_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.ai_request_logs TO authenticated;
GRANT INSERT, SELECT ON public.ai_request_logs TO service_role;
GRANT SELECT ON public.profiles TO service_role;

DROP POLICY IF EXISTS "admins_read_ai_request_logs" ON public.ai_request_logs;
CREATE POLICY "admins_read_ai_request_logs" ON public.ai_request_logs
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ));

DROP POLICY IF EXISTS "admins_insert_ai_request_logs" ON public.ai_request_logs;
CREATE POLICY "admins_insert_ai_request_logs" ON public.ai_request_logs
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ));

DROP POLICY IF EXISTS "admins_update_ai_request_logs" ON public.ai_request_logs;
CREATE POLICY "admins_update_ai_request_logs" ON public.ai_request_logs
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ));

DROP POLICY IF EXISTS "admins_delete_ai_request_logs" ON public.ai_request_logs;
CREATE POLICY "admins_delete_ai_request_logs" ON public.ai_request_logs
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ));

CREATE INDEX IF NOT EXISTS ai_request_logs_created_at_idx
  ON public.ai_request_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS ai_request_logs_provider_created_at_idx
  ON public.ai_request_logs (provider, created_at DESC);
CREATE INDEX IF NOT EXISTS ai_request_logs_request_id_idx
  ON public.ai_request_logs (request_id);

REVOKE ALL ON public.profiles FROM anon;
REVOKE INSERT, DELETE ON public.profiles FROM authenticated;
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url) ON public.profiles TO authenticated;

REVOKE ALL ON public.chats FROM anon;
REVOKE INSERT, UPDATE ON public.chats FROM authenticated;
GRANT SELECT, DELETE ON public.chats TO authenticated;
GRANT INSERT (title, pinned, shared) ON public.chats TO authenticated;
GRANT UPDATE (title, pinned, shared, updated_at) ON public.chats TO authenticated;

REVOKE ALL ON public.messages FROM anon;
REVOKE INSERT, UPDATE ON public.messages FROM authenticated;
GRANT SELECT, DELETE ON public.messages TO authenticated;
GRANT INSERT (chat_id, role, content) ON public.messages TO authenticated;
GRANT UPDATE (role, content) ON public.messages TO authenticated;
