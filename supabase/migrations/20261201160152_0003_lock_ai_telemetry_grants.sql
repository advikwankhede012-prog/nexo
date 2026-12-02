/*
# NovaGPT — lock provider telemetry grants

1. Modified Tables
- `ai_request_logs`: removes default public Data API privileges and leaves browser access read-only for authenticated administrators through RLS.

2. Security
- Anonymous users receive no privileges on AI telemetry.
- Authenticated users cannot insert, update, or delete telemetry rows from the browser.
- The server role retains the privileges needed to record provider attempts and calculate health metrics.
- Existing administrator read policies remain unchanged.

3. Important Notes
- Provider keys, raw provider errors, usage records, and cost records remain server-controlled.
- This migration changes privileges only and does not delete data.
*/

REVOKE ALL ON public.ai_request_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.ai_request_logs FROM authenticated;
GRANT SELECT ON public.ai_request_logs TO authenticated;
GRANT INSERT, SELECT ON public.ai_request_logs TO service_role;
