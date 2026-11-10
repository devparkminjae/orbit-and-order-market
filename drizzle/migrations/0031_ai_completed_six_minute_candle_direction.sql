CREATE TABLE public.ai_candle_decisions (
 stock_id uuid PRIMARY KEY REFERENCES public.stocks(id),
 bucket bigint NOT NULL,
 trigger_side text CHECK (trigger_side IN ('buy','sell')),
 chosen_side text CHECK (chosen_side IN ('buy','sell'))
);
GRANT ALL ON public.ai_candle_decisions TO service_role;
ALTER TABLE public.ai_candle_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_candle_decisions FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.ai_candle_reversal(p_opens numeric[], p_closes numeric[])
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE
 WHEN p_opens[3] > 0 AND p_closes[3] >= p_opens[3]*1.5 THEN 'sell'
 WHEN p_opens[3] > 0 AND p_closes[3] <= p_opens[3]*.7 THEN 'buy'
 WHEN p_opens[1]>0 AND p_opens[2]>0 AND p_opens[3]>0 AND p_closes[1]<p_opens[1] AND p_closes[2]<p_opens[2] AND p_closes[3]<p_opens[3] THEN 'buy'
 WHEN p_opens[1]>0 AND p_opens[2]>0 AND p_opens[3]>0 AND p_closes[1]>p_opens[1] AND p_closes[2]>p_opens[2] AND p_closes[3]>p_opens[3] THEN 'sell'
 ELSE NULL END
$$;
CREATE OR REPLACE FUNCTION public.ai_candle_choose(p_trigger text, p_draw double precision)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE WHEN p_trigger IS NULL THEN NULL WHEN p_draw<.8 THEN p_trigger WHEN p_trigger='buy' THEN 'sell' ELSE 'buy' END
$$;
CREATE OR REPLACE FUNCTION public._ai_completed_candle_signal(p_stock uuid, p_bucket bigint)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.ai_candle_reversal(array_agg(o.price ORDER BY g.b),array_agg(c.price ORDER BY g.b))
 FROM generate_series(p_bucket-1080,p_bucket-360,360) g(b)
 LEFT JOIN LATERAL (SELECT t.price FROM public.trades t WHERE t.stock_id=p_stock AND t.created_at>=to_timestamp(g.b) AND t.created_at<to_timestamp(g.b+360) ORDER BY t.created_at,t.id LIMIT 1) o ON true
 LEFT JOIN LATERAL (SELECT t.price FROM public.trades t WHERE t.stock_id=p_stock AND t.created_at>=to_timestamp(g.b) AND t.created_at<to_timestamp(g.b+360) ORDER BY t.created_at DESC,t.id DESC LIMIT 1) c ON true
$$;
REVOKE ALL ON FUNCTION public._ai_completed_candle_signal(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._ai_completed_candle_signal(uuid,bigint) TO service_role;

DO $migration$
DECLARE definition text; old_block text;
BEGIN
 SELECT pg_get_functiondef('public.bot_tick()'::regprocedure) INTO definition;
 IF position('v_rev_dir:=public.ai_reversion_side(v_price,v_target);' IN definition)=0 THEN RAISE EXCEPTION 'Unexpected bot_tick implementation'; END IF;
 definition:=replace(definition,'v_hourly numeric;', 'v_hourly numeric;
v_candle_bucket bigint;
v_candle_trigger text;
v_candle_side text;');
 definition:=replace(definition,'v_signal:=NULL; v_news_price:=NULL; v_hourly:=NULL;', 'v_signal:=NULL; v_news_price:=NULL; v_hourly:=NULL;
v_candle_bucket:=(floor(extract(epoch FROM now())/360)*360)::bigint;
SELECT d.chosen_side INTO v_candle_side FROM public.ai_candle_decisions d WHERE d.stock_id=v_stock.id AND d.bucket=v_candle_bucket;
IF NOT FOUND THEN
 v_candle_trigger:=public._ai_completed_candle_signal(v_stock.id,v_candle_bucket);
 v_candle_side:=public.ai_candle_choose(v_candle_trigger,random());
 INSERT INTO public.ai_candle_decisions(stock_id,bucket,trigger_side,chosen_side) VALUES(v_stock.id,v_candle_bucket,v_candle_trigger,v_candle_side)
 ON CONFLICT(stock_id) DO UPDATE SET bucket=EXCLUDED.bucket,trigger_side=EXCLUDED.trigger_side,chosen_side=EXCLUDED.chosen_side;
END IF;');
 -- Retain the existing recent-price safety reference; remove rolling trend targets.
 definition:=regexp_replace(definition,'SELECT tr.price INTO v_previous[^\n]*\n','');
 definition:=regexp_replace(definition,'SELECT avg\(r.price\) INTO v_reference[^\n]*\n','');
 definition:=regexp_replace(definition,'SELECT percentile_cont\(.5\) WITHIN GROUP \(ORDER BY tr.price\) INTO v_anchor[^\n]*\n','');
 definition:=regexp_replace(definition,'SELECT CASE WHEN count\(\*\)>=3[^\n]*\n','');
 definition:=regexp_replace(definition,'v_anchor:=coalesce[^\n]*\n','');
 definition:=regexp_replace(definition,'v_target:=CASE[^\n]*\n','');
 definition:=replace(definition,'v_rev_dir:=public.ai_reversion_side(v_price,v_target);','v_rev_dir:=v_candle_side;');
 definition:=regexp_replace(definition,'v_dev:=CASE[^\n]*','v_dev:=0;');
 definition:=replace(definition,'v_rev_p:=public.ai_reversion_probability(v_price,v_target);','v_rev_p:=.35;');
 definition:=regexp_replace(definition,'v_bias:=CASE[^\n]*','v_bias:=CASE WHEN v_is_liquidity OR v_rev_dir IS NOT NULL THEN ''both'' WHEN v_signal=''positive'' THEN ''buy'' WHEN v_signal=''negative'' THEN ''sell'' ELSE ''both'' END;');
 IF position('public.ai_reversion_side(v_price,v_target)' IN definition)>0 OR position('public.ai_trade_bias(v_price,v_previous' IN definition)>0 OR position('v_candle_side:=public.ai_candle_choose' IN definition)=0 THEN RAISE EXCEPTION 'Candle replacement incomplete'; END IF;
 EXECUTE definition;
END
$migration$;
COMMENT ON TABLE public.ai_candle_decisions IS 'Private, bounded one-row-per-stock six-minute AI direction cache. 80 percent is AI intent, not guaranteed market candle color. No price writes.';