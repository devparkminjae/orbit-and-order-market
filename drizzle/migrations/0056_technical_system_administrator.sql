ALTER TABLE public.user_roles
  DROP CONSTRAINT user_roles_role_check;

ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_role_check
  CHECK (role IN ('admin', 'deputy', 'technical_admin'));

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'technical_admin'
FROM public.accounts
WHERE username = '박민재'
  AND NOT is_bot
ON CONFLICT DO NOTHING;
