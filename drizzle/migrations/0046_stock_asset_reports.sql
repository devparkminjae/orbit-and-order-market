CREATE TABLE public.stock_asset_reports (
  stock_id uuid NOT NULL REFERENCES public.stocks(id) ON DELETE CASCADE,
  quarter integer NOT NULL CHECK (quarter > 0),
  assets numeric NOT NULL CHECK (assets >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (stock_id, quarter)
);
GRANT SELECT ON public.stock_asset_reports TO authenticated;
GRANT ALL ON public.stock_asset_reports TO service_role;
ALTER TABLE public.stock_asset_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players read asset reports" ON public.stock_asset_reports FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.asset_change_pct(p_previous numeric, p_current numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN p_previous IS NULL OR p_previous <= 0 THEN NULL ELSE round((p_current / p_previous - 1) * 100, 2) END
$$;

CREATE OR REPLACE FUNCTION public.announce_stock_assets(p_stock uuid, p_assets numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_name text; v_prev_q integer; v_prev numeric; v_q integer; v_pct numeric; v_title text; v_body text; v_sentiment text := 'neutral';
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin(v_uid) THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_assets IS NULL OR p_assets < 0 OR p_assets > 1e18 THEN RAISE EXCEPTION 'invalid_assets'; END IF;
  PERFORM m.k FROM public.sim_meta m WHERE m.k = 'bot_tick' FOR UPDATE;
  SELECT s.name INTO v_name FROM public.stocks s WHERE s.id = p_stock AND NOT s.delisted FOR UPDATE;
  IF v_name IS NULL THEN RAISE EXCEPTION 'invalid_stock'; END IF;
  SELECT r.quarter, r.assets INTO v_prev_q, v_prev FROM public.stock_asset_reports r WHERE r.stock_id = p_stock ORDER BY r.quarter DESC LIMIT 1;
  v_q := coalesce(v_prev_q, 0) + 1;
  INSERT INTO public.stock_asset_reports(stock_id, quarter, assets) VALUES (p_stock, v_q, p_assets);
  v_pct := public.asset_change_pct(v_prev, p_assets);
  IF v_pct IS NULL THEN
    v_title := v_name || ' 이번 분기 재산 공개';
  ELSIF v_pct > 0 THEN
    v_title := v_name || ' 이번 분기 재산 전분기에 비해 ' || rtrim(to_char(v_pct, 'FM999999999999990.99'), '.') || '% 증가'; v_sentiment := 'positive';
  ELSIF v_pct < 0 THEN
    v_title := v_name || ' 이번 분기 재산 전분기에 비해 ' || rtrim(to_char(abs(v_pct), 'FM999999999999990.99'), '.') || '% 감소'; v_sentiment := 'negative';
  ELSE
    v_title := v_name || ' 이번 분기 재산 전분기와 동일';
  END IF;
  v_body := '이번 분기 재산: $' || rtrim(to_char(p_assets, 'FM999,999,999,999,999,999,990.99'), '.')
    || CASE WHEN v_prev IS NULL THEN '' ELSE ' (전분기: $' || rtrim(to_char(v_prev, 'FM999,999,999,999,999,999,990.99'), '.') || ')' END;
  PERFORM public.publish_world_news(v_uid, left(v_title, 200), v_body,
    jsonb_build_array(jsonb_build_object('stock_id', p_stock, 'sentiment', v_sentiment, 'reason', '')));
  RETURN jsonb_build_object('quarter', v_q, 'change_pct', v_pct);
END $$;
REVOKE ALL ON FUNCTION public.announce_stock_assets(uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.announce_stock_assets(uuid, numeric) TO authenticated;