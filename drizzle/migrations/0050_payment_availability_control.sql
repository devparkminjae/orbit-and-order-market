CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.accounts(id)
);

INSERT INTO public.app_settings (key, enabled)
VALUES ('payments_enabled', false);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.app_settings TO service_role;
