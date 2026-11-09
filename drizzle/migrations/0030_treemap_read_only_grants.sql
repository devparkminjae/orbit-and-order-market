REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.market_treemaps FROM authenticated, anon;
REVOKE SELECT ON public.market_treemaps FROM anon;
GRANT SELECT ON public.market_treemaps TO authenticated;
GRANT ALL ON public.market_treemaps TO service_role;