CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uname text := coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1));
BEGIN
  INSERT INTO public.accounts (id, username)
  VALUES (new.id, uname);

  IF uname = '관리자2' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (new.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN new;
END;
$$;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'
FROM public.accounts
WHERE username = '관리자2'
  AND NOT is_bot
ON CONFLICT DO NOTHING;
