CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uname text := coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1));
BEGIN
  -- Sign-up only creates the player account. Roles are never derived from a chosen name.
  INSERT INTO public.accounts (id, username)
  VALUES (new.id, uname);
  RETURN new;
END;
$$;