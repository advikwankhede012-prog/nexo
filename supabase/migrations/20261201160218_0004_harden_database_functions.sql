/*
# NovaGPT — harden database helper functions

1. Modified Functions
- `public.touch_updated_at`: fixes its search path to the trusted `public` schema before it runs.
- `public.handle_new_user`: keeps automatic profile creation for the auth trigger but removes remote execution privileges.

2. Security
- Prevents caller-controlled schema lookup in the timestamp trigger.
- Signed-in and anonymous clients cannot invoke the SECURITY DEFINER signup helper through the Data API.
- The auth trigger continues to invoke the helper internally.

3. Important Notes
- No application data is changed or deleted.
- These functions remain server/database controlled.
*/

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
