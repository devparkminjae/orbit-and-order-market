CREATE TABLE public.market_indices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 40), created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.market_indices TO authenticated;
GRANT ALL ON public.market_indices TO service_role;
ALTER TABLE public.market_indices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players read indices" ON public.market_indices FOR SELECT TO authenticated USING (true);
CREATE TABLE public.market_index_members (index_id uuid NOT NULL REFERENCES public.market_indices(id), stock_id uuid NOT NULL REFERENCES public.stocks(id), PRIMARY KEY(index_id,stock_id));
GRANT SELECT ON public.market_index_members TO authenticated;
GRANT ALL ON public.market_index_members TO service_role;
ALTER TABLE public.market_index_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players read index members" ON public.market_index_members FOR SELECT TO authenticated USING (true);
CREATE OR REPLACE FUNCTION public.create_market_index(p_name text,p_stocks uuid[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_count integer;
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'invalid name'; END IF;
SELECT count(DISTINCT x) INTO v_count FROM unnest(p_stocks) x;
IF v_count < 1 OR v_count > 100 OR v_count <> cardinality(p_stocks) THEN RAISE EXCEPTION 'invalid selection'; END IF;
IF (SELECT count(*) FROM public.stocks WHERE id=ANY(p_stocks) AND NOT delisted) <> v_count THEN RAISE EXCEPTION 'select listed stocks'; END IF;
INSERT INTO public.market_indices(name,created_by) VALUES(btrim(p_name),auth.uid()) RETURNING id INTO v_id;
INSERT INTO public.market_index_members(index_id,stock_id) SELECT v_id,unnest(p_stocks);
RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.create_market_index(text,uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_market_index(text,uuid[]) TO authenticated;
COMMENT ON TABLE public.market_indices IS 'View-only sum-of-component-price indices, deliberately separate from stocks to prevent trading and AI orders.';