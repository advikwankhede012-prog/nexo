/*
# Per-user token quota and monthly usage

1. New Functions
- `token_quota_for_plan(plan)`: the monthly token allowance for each subscription plan.
  trial 50,000; student 500,000; basic 1,000,000; premium 2,500,000; pro 5,000,000; team 20,000,000.
- `get_my_token_usage()`: returns the calling user's plan quota, tokens used this month
  (sum of successful AI request tokens), remaining tokens, and the current period bounds.

2. Security
- `get_my_token_usage` is SECURITY DEFINER so it can aggregate the caller's own rows from
  `ai_request_logs` (which regular users cannot read directly); it exposes only aggregate
  token counts for the caller, derived from `auth.uid()` — never another user's data.
- EXECUTE revoked from PUBLIC and anon; granted to authenticated only.
- No new tables and no RLS changes.
*/

CREATE OR REPLACE FUNCTION public.token_quota_for_plan(p_plan text)
RETURNS bigint
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT CASE p_plan
    WHEN 'trial' THEN 50000::bigint
    WHEN 'student' THEN 500000::bigint
    WHEN 'basic' THEN 1000000::bigint
    WHEN 'premium' THEN 2500000::bigint
    WHEN 'pro' THEN 5000000::bigint
    WHEN 'team' THEN 20000000::bigint
    ELSE 50000::bigint
  END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_token_usage()
RETURNS TABLE (quota bigint, used bigint, remaining bigint, period_start timestamptz, period_end timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan text;
  v_quota bigint;
  v_used bigint;
  v_start timestamptz := date_trunc('month', now());
  v_end timestamptz := date_trunc('month', now()) + interval '1 month';
BEGIN
  SELECT pr.plan INTO v_plan FROM public.profiles pr WHERE pr.id = auth.uid();
  IF v_plan IS NULL THEN
    RETURN;
  END IF;

  v_quota := public.token_quota_for_plan(v_plan);

  SELECT COALESCE(SUM(l.input_tokens + l.output_tokens), 0) INTO v_used
  FROM public.ai_request_logs l
  WHERE l.user_id = auth.uid()
    AND l.status = 'success'
    AND l.created_at >= v_start
    AND l.created_at < v_end;

  RETURN QUERY
  SELECT v_quota, v_used, GREATEST(v_quota - v_used, 0::bigint), v_start, v_end;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_token_usage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_token_usage() TO authenticated;
