CREATE OR REPLACE FUNCTION public.ai_candle_flow_side(p_bias text,p_draw double precision)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN p_draw < CASE WHEN p_bias='buy' THEN .6 WHEN p_bias='sell' THEN .4 ELSE .5 END THEN 'buy' ELSE 'sell' END
$$;
REVOKE ALL ON FUNCTION public.ai_candle_flow_side(text,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ai_candle_flow_side(text,double precision) TO service_role;
DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.bot_tick()'::regprocedure) INTO definition;
 IF position('v_rev_dir:=v_candle_side;' IN definition)=0 OR position('v_rev_dir IS DISTINCT FROM ''sell''' IN definition)=0 THEN RAISE EXCEPTION 'Unexpected bot_tick implementation'; END IF;
 definition:=replace(definition,'v_rev_dir:=v_candle_side;', 'v_rev_dir:=CASE WHEN v_is_liquidity THEN CASE WHEN v_bot.bot_rank%2=0 THEN ''sell'' ELSE ''buy'' END ELSE public.ai_candle_flow_side(coalesce(v_candle_side,CASE WHEN v_signal=''positive'' THEN ''buy'' WHEN v_signal=''negative'' THEN ''sell'' END),random()) END;');
 definition:=replace(definition,'v_rev_p:=.35;','v_rev_p:=.03;');
 definition:=replace(definition,'v_bias:=CASE WHEN v_is_liquidity OR v_rev_dir IS NOT NULL THEN ''both'' WHEN v_signal=''positive'' THEN ''buy'' WHEN v_signal=''negative'' THEN ''sell'' ELSE ''both'' END;', 'v_bias:=CASE WHEN v_is_liquidity OR v_candle_side IS NOT NULL THEN ''both'' WHEN v_signal=''positive'' THEN ''buy'' WHEN v_signal=''negative'' THEN ''sell'' ELSE ''both'' END;');
 definition:=replace(definition,'v_buy_market:=v_best_ask IS NOT NULL AND v_rev_dir IS DISTINCT FROM ''sell'' AND ((v_rev_dir=''buy'' AND random()<v_rev_p) OR (v_is_liquidity AND v_liquidity_action=''buy'') OR (NOT v_is_liquidity AND ((v_signal=''positive'' AND v_bot.bot_rank=3) OR (v_bias=''buy'' AND random()<.35))));','v_buy_market:=v_best_ask IS NOT NULL AND v_rev_dir=''buy'' AND ((v_is_liquidity AND v_liquidity_action=''buy'') OR (NOT v_is_liquidity AND (random()<v_rev_p OR (v_signal=''positive'' AND v_bot.bot_rank=3))));');
 definition:=replace(definition,'v_sell_market:=v_best_bid IS NOT NULL AND v_rev_dir IS DISTINCT FROM ''buy'' AND ((v_rev_dir=''sell'' AND random()<v_rev_p) OR (v_is_liquidity AND v_liquidity_action=''sell'') OR (NOT v_is_liquidity AND ((v_signal=''negative'' AND v_bot.bot_rank=3) OR (v_bias=''sell'' AND random()<.35))));','v_sell_market:=v_best_bid IS NOT NULL AND v_rev_dir=''sell'' AND ((v_is_liquidity AND v_liquidity_action=''sell'') OR (NOT v_is_liquidity AND (random()<v_rev_p OR (v_signal=''negative'' AND v_bot.bot_rank=3))));');
 IF position('v_rev_dir IS DISTINCT FROM' IN definition)>0 OR position('public.ai_candle_flow_side(coalesce' IN definition)=0 OR position('v_rev_p:=.03;' IN definition)=0 THEN RAISE EXCEPTION 'Mixed flow replacement incomplete'; END IF;
 EXECUTE definition;
END
$migration$;
COMMENT ON TABLE public.ai_candle_decisions IS 'Private one-row-per-stock completed-candle bias cache, not an exclusive execution direction. Both market sides remain possible; prices change only through matching.';