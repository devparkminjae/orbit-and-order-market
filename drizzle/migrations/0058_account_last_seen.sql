ALTER TABLE public.accounts
  ADD COLUMN last_seen_at timestamptz;

CREATE INDEX accounts_last_seen_at_idx
  ON public.accounts (last_seen_at DESC)
  WHERE NOT is_bot;

CREATE OR REPLACE FUNCTION public.record_account_visit()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_last_seen timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.accounts
  SET last_seen_at = now()
  WHERE id = v_user_id
    AND NOT is_bot
    AND (last_seen_at IS NULL OR last_seen_at < now() - interval '5 minutes')
  RETURNING last_seen_at INTO v_last_seen;

  IF v_last_seen IS NULL THEN
    SELECT last_seen_at INTO v_last_seen
    FROM public.accounts
    WHERE id = v_user_id AND NOT is_bot;
  END IF;

  RETURN v_last_seen;
END;
$$;

REVOKE ALL ON FUNCTION public.record_account_visit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_account_visit() TO authenticated;
