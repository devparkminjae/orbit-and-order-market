CREATE TABLE public.ai_stock_controls (stock_id uuid PRIMARY KEY REFERENCES public.stocks(id), direction text CHECK(direction IN ('buy','sell')), reference_price numeric CHECK(reference_price>=.0002), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.ai_stock_controls TO authenticated;
GRANT ALL ON public.ai_stock_controls TO service_role;
ALTER TABLE public.ai_stock_controls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators read AI stock controls" ON public.ai_stock_controls FOR SELECT TO authenticated USING(public.is_admin(auth.uid()));
CREATE FUNCTION public.ai_control_side(p_price numeric,p_reference numeric,p_direction text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN p_reference IS NOT NULL AND p_price>=p_reference*2 THEN 'sell' WHEN p_reference IS NOT NULL AND p_price<=p_reference*.5 THEN 'buy' ELSE p_direction END $$;
CREATE FUNCTION public.ai_control_price_allowed(p_price numeric,p_reference numeric) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT p_reference IS NULL OR p_price BETWEEN p_reference*.5 AND p_reference*2 $$;
REVOKE ALL ON FUNCTION public.ai_control_side(numeric,numeric,text),public.ai_control_price_allowed(numeric,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ai_control_side(numeric,numeric,text),public.ai_control_price_allowed(numeric,numeric) TO service_role;
CREATE FUNCTION public.admin_set_ai_stock_control(p_stock uuid,p_direction text,p_reference numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'admin only'; END IF;
 IF p_direction IS NOT NULL AND p_direction NOT IN ('buy','sell') THEN RAISE EXCEPTION 'invalid direction'; END IF;
 IF p_reference IS NOT NULL AND (p_reference<.0002 OR p_reference::text IN ('NaN','Infinity','-Infinity')) THEN RAISE EXCEPTION 'invalid reference'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.stocks WHERE id=p_stock AND NOT delisted) THEN RAISE EXCEPTION 'stock not tradable'; END IF;
 PERFORM 1 FROM public.sim_meta WHERE k='bot_tick' FOR UPDATE;
 INSERT INTO public.ai_stock_controls(stock_id,direction,reference_price) VALUES(p_stock,p_direction,round(p_reference,4)) ON CONFLICT(stock_id) DO UPDATE SET direction=excluded.direction,reference_price=excluded.reference_price,updated_at=now();
 FOR o IN SELECT ord.id,ord.user_id FROM public.orders ord JOIN public.accounts a ON a.id=ord.user_id WHERE ord.stock_id=p_stock AND ord.status='open' AND a.is_bot ORDER BY ord.id LOOP PERFORM public._cancel_order(o.id,o.user_id); END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_ai_stock_control(uuid,text,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_ai_stock_control(uuid,text,numeric) TO authenticated,service_role;
DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public._place_order(uuid,uuid,text,text,numeric,bigint)'::regprocedure) INTO definition;
 IF position('v_filled_orders uuid[]' IN definition)=0 THEN RAISE EXCEPTION 'unexpected matching function'; END IF;
 definition:=replace(definition,'v_filled_orders uuid[] := ''{}'';','v_filled_orders uuid[] := ''{}''; v_ai boolean; v_control_reference numeric;');
 definition:=replace(definition,'IF p_type = ''limit'' THEN p_price := round(p_price, 4); END IF;', 'SELECT is_bot INTO v_ai FROM public.accounts WHERE id=p_user;
 SELECT reference_price INTO v_control_reference FROM public.ai_stock_controls WHERE stock_id=p_stock;
 IF p_type = ''limit'' THEN p_price := round(p_price,4);
 IF v_ai AND v_control_reference IS NOT NULL THEN p_price:=greatest(ceil(v_control_reference*.5*10000)/10000,least(floor(v_control_reference*2*10000)/10000,p_price)); END IF; END IF;');
 definition:=replace(definition,'AND user_id <> p_user AND (p_type', 'AND user_id <> p_user AND (NOT (v_ai OR EXISTS(SELECT 1 FROM public.accounts a WHERE a.id=orders.user_id AND a.is_bot)) OR public.ai_control_price_allowed(price,v_control_reference)) AND (p_type');
 IF position('public.ai_control_price_allowed(price,v_control_reference)' IN definition)=0 THEN RAISE EXCEPTION 'matching band missing'; END IF;
 EXECUTE definition;
 SELECT pg_get_functiondef('public.bot_tick()'::regprocedure) INTO definition;
 IF position('v_rev_p:=.03;' IN definition)=0 THEN RAISE EXCEPTION 'unexpected bot tick'; END IF;
 definition:=replace(definition,'v_candle_side text;','v_candle_side text; v_admin_direction text; v_control_reference numeric; v_control_side text;');
 definition:=replace(definition,'v_signal:=NULL; v_news_price:=NULL; v_hourly:=NULL;', 'v_signal:=NULL; v_news_price:=NULL; v_hourly:=NULL; SELECT direction,reference_price INTO v_admin_direction,v_control_reference FROM public.ai_stock_controls WHERE stock_id=v_stock.id;');
 definition:=replace(definition,'v_step:=public.ai_quote_step(v_price);','IF v_control_reference IS NOT NULL THEN v_price:=greatest(v_control_reference*.5,least(v_control_reference*2,v_price)); END IF; v_step:=public.ai_quote_step(v_price); v_control_side:=public.ai_control_side(v_price,v_control_reference,v_admin_direction);');
 definition:=replace(definition,'v_dev:=0;', 'IF v_control_side IS NOT NULL THEN v_rev_dir:=v_control_side; END IF; v_dev:=0;');
 definition:=replace(definition,'v_rev_p:=.03;', 'v_rev_p:=CASE WHEN v_control_side IS NOT NULL THEN .2 ELSE .03 END;');
 definition:=replace(definition,'v_liquidity_action:=coalesce', 'IF v_control_side IS NOT NULL THEN v_bias:=''both''; END IF; v_liquidity_action:=coalesce');
 definition:=replace(definition,'AND NOT v_is_liquidity AND', 'AND v_control_side IS NULL AND NOT v_is_liquidity AND');
 definition:=replace(definition,'AND ord.user_id<>v_bot.id;', 'AND ord.user_id<>v_bot.id AND public.ai_control_price_allowed(ord.price,v_control_reference);');
 definition:=replace(definition,'v_px:=CASE WHEN v_is_liquidity OR v_rev_dir=''buy''', 'v_px:=CASE WHEN v_control_side IS NOT NULL OR v_is_liquidity OR v_rev_dir=''buy''');
 EXECUTE definition;
END $migration$;
COMMENT ON TABLE public.ai_stock_controls IS 'Admin-only persistent per-stock AI intent and reference-price band; boundary direction overrides intent. Matching filters all fills involving AI, never player-only fills; no direct price writes.';