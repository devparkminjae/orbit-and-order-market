CREATE TABLE public.market_treemaps (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 40),
 stock_ids uuid[] NOT NULL CHECK (cardinality(stock_ids) > 0),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.market_treemaps TO authenticated;
GRANT ALL ON public.market_treemaps TO service_role;
ALTER TABLE public.market_treemaps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read shared treemaps" ON public.market_treemaps FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE OR REPLACE FUNCTION public.save_market_treemap(p_name text, p_stocks uuid[], p_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_count integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'invalid name'; END IF;
 SELECT count(DISTINCT x) INTO v_count FROM unnest(p_stocks) x;
 IF v_count < 1 OR v_count <> cardinality(p_stocks) THEN RAISE EXCEPTION 'invalid selection'; END IF;
 IF (SELECT count(*) FROM public.stocks WHERE id=ANY(p_stocks) AND NOT delisted) <> v_count THEN RAISE EXCEPTION 'select listed stocks'; END IF;
 IF p_id IS NULL THEN
  INSERT INTO public.market_treemaps(name,stock_ids,created_by) VALUES(btrim(p_name),p_stocks,auth.uid()) RETURNING id INTO v_id;
 ELSE
  UPDATE public.market_treemaps SET name=btrim(p_name),stock_ids=p_stocks,updated_at=now() WHERE id=p_id RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'treemap not found'; END IF;
 END IF;
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_market_treemap(text,uuid[],uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_market_treemap(text,uuid[],uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_market_treemap(text,uuid[],uuid) TO service_role;