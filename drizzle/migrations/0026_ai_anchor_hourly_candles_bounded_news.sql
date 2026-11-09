CREATE OR REPLACE FUNCTION public.bot_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
v_tick timestamptz;
v_stock record;
v_bot record;
v_order record;
v_signal text;
v_bias text;
v_liquidity_action text;
v_price numeric;
v_previous numeric;
v_reference numeric;
v_step numeric;
v_bid numeric;
v_ask numeric;
v_px numeric;
v_best_bid numeric;
v_best_ask numeric;
v_held bigint;
v_cash numeric;
v_cost numeric;
v_qty bigint;
v_level integer;
v_stock_count integer;
v_is_liquidity boolean;
v_buy_market boolean;
v_sell_market boolean;
v_anchor numeric;
v_target numeric;
v_rev_dir text;
v_rev_p numeric;
v_dev numeric;
v_fair numeric;
v_depth numeric;
v_news_price numeric;
v_hourly numeric;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
UPDATE public.sim_meta m SET ts=now() WHERE m.k='bot_tick' AND m.ts<now()-interval '4 seconds' RETURNING m.ts INTO v_tick;
IF v_tick IS NULL THEN RETURN; END IF;
PERFORM public._clear_ai_orders(NULL,false,now()-interval '30 seconds');
SELECT count(*)::integer INTO v_stock_count FROM public.stocks s WHERE NOT s.delisted;
FOR v_stock IN SELECT s.id,row_number() OVER(ORDER BY s.id) AS stock_rank FROM public.stocks s WHERE NOT s.delisted LOOP
v_signal:=NULL; v_news_price:=NULL; v_hourly:=NULL;
SELECT i.sentiment,i.publication_price INTO v_signal,v_news_price FROM public.news_stock_impacts i JOIN public.news n ON n.id=i.news_id WHERE i.stock_id=v_stock.id AND n.created_at>now()-interval '5 days' ORDER BY n.created_at DESC,n.id DESC LIMIT 1;
SELECT tr.price INTO v_previous FROM public.trades tr WHERE tr.stock_id=v_stock.id ORDER BY tr.created_at DESC,tr.id DESC OFFSET 1 LIMIT 1;
SELECT avg(r.price) INTO v_reference FROM (SELECT tr.price FROM public.trades tr WHERE tr.stock_id=v_stock.id ORDER BY tr.created_at DESC,tr.id DESC LIMIT 100) r;
SELECT percentile_cont(.5) WITHIN GROUP (ORDER BY tr.price) INTO v_anchor FROM public.trades tr WHERE tr.stock_id=v_stock.id AND tr.created_at>now()-interval '3 hours';
SELECT percentile_cont(.5) WITHIN GROUP (ORDER BY r.price) INTO v_fair FROM (SELECT tr.price FROM public.trades tr WHERE tr.stock_id=v_stock.id ORDER BY tr.created_at DESC,tr.id DESC LIMIT 100) r;
SELECT CASE WHEN count(*)>=3 THEN percentile_cont(.5) WITHIN GROUP (ORDER BY hc.price) END INTO v_hourly FROM generate_series(date_trunc('hour',now())-interval '23 hours',date_trunc('hour',now()),interval '1 hour') g(h) CROSS JOIN LATERAL (SELECT tr.price FROM public.trades tr WHERE tr.stock_id=v_stock.id AND tr.created_at>=g.h AND tr.created_at<g.h+interval '1 hour' ORDER BY tr.created_at DESC LIMIT 1) hc;
v_anchor:=coalesce(v_hourly,v_anchor,v_reference);
v_target:=CASE WHEN v_signal='positive' AND v_news_price>0 AND v_anchor>0 THEN least(v_anchor*1.05,greatest(v_news_price*1.05,v_anchor)) WHEN v_signal='negative' AND v_news_price>0 AND v_anchor>0 THEN greatest(v_anchor*.95,least(v_news_price*.95,v_anchor)) ELSE public.ai_reversion_target(v_anchor,v_signal) END;
FOR v_bot IN SELECT acc.id,row_number() OVER(ORDER BY acc.id) AS bot_rank FROM public.accounts acc WHERE acc.is_bot AND acc.bot_active ORDER BY random() LOOP
v_is_liquidity:=v_stock_count>0 AND (floor((v_bot.bot_rank-1)/2)::integer%v_stock_count)+1=v_stock.stock_rank;
SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=v_stock.id;
v_price:=public.ai_fair_price(v_price,v_fair);
v_step:=public.ai_quote_step(v_price);
v_rev_dir:=public.ai_reversion_side(v_price,v_target);
v_dev:=CASE WHEN v_target IS NULL OR v_target<=0 THEN 0 ELSE abs(v_price/v_target-1) END;
v_rev_p:=public.ai_reversion_probability(v_price,v_target);
v_bias:=CASE WHEN v_is_liquidity THEN 'both' WHEN v_rev_dir IS NOT NULL THEN 'both' ELSE public.ai_trade_bias(v_price,v_previous,v_target,v_signal) END;
v_liquidity_action:=coalesce(v_rev_dir,CASE WHEN v_bot.bot_rank%2=0 THEN 'sell' ELSE 'buy' END);
FOR v_order IN SELECT ord.id FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.status='open' AND NOT v_is_liquidity AND ((v_bias='buy' AND ord.side='sell') OR (v_bias='sell' AND ord.side='buy')) ORDER BY ord.id LOOP
PERFORM public._cancel_order(v_order.id,v_bot.id);
END LOOP;
SELECT acc.cash INTO v_cash FROM public.accounts acc WHERE acc.id=v_bot.id;
SELECT h.qty,h.avg_cost INTO v_held,v_cost FROM public.holdings h WHERE h.user_id=v_bot.id AND h.stock_id=v_stock.id;
v_held:=coalesce(v_held,0);
v_cost:=coalesce(v_cost,0);
SELECT min(ord.price) FILTER(WHERE ord.side='sell'),max(ord.price) FILTER(WHERE ord.side='buy') INTO v_best_ask,v_best_bid
FROM public.orders ord JOIN public.accounts counterparty ON counterparty.id=ord.user_id AND counterparty.is_bot AND counterparty.bot_active
WHERE ord.stock_id=v_stock.id AND ord.status='open' AND ord.user_id<>v_bot.id;
IF v_bias IN ('buy','both') THEN
v_buy_market:=v_best_ask IS NOT NULL AND v_rev_dir IS DISTINCT FROM 'sell' AND ((v_rev_dir='buy' AND random()<v_rev_p) OR (v_is_liquidity AND v_liquidity_action='buy') OR (NOT v_is_liquidity AND ((v_signal='positive' AND v_bot.bot_rank=3) OR (v_bias='buy' AND random()<.35))));
IF v_buy_market THEN
SELECT coalesce(sum(ord.remaining),0) INTO v_depth FROM public.orders ord WHERE ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open' AND ord.user_id<>v_bot.id AND ord.price<=v_price*1.03;
v_qty:=least(300::bigint,floor((10+random()*291)*(1+least(v_dev,.1)*10))::bigint,floor((v_cash/greatest(v_stock_count,1))/v_best_ask)::bigint,floor(v_depth)::bigint);
IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'buy','market',NULL,v_qty); END IF;
END IF;
FOR v_level IN 1..3 LOOP
v_bid:=greatest(.0001,round(v_price-v_step*v_level,4));
IF (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open')<3
AND NOT EXISTS (SELECT 1 FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open' AND ord.price=v_bid) THEN
SELECT acc.cash INTO v_cash FROM public.accounts acc WHERE acc.id=v_bot.id;
v_qty:=least(10::bigint+floor(random()*291)::bigint,floor((v_cash/greatest(v_stock_count,1))/v_bid)::bigint);
IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'buy','limit',v_bid,v_qty); END IF;
END IF;
END LOOP;
END IF;
IF v_bias IN ('sell','both') THEN
v_sell_market:=v_best_bid IS NOT NULL AND v_rev_dir IS DISTINCT FROM 'buy' AND ((v_rev_dir='sell' AND random()<v_rev_p) OR (v_is_liquidity AND v_liquidity_action='sell') OR (NOT v_is_liquidity AND ((v_signal='negative' AND v_bot.bot_rank=3) OR (v_bias='sell' AND random()<.35))));
IF v_sell_market THEN
SELECT coalesce(sum(ord.remaining),0) INTO v_depth FROM public.orders ord WHERE ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open' AND ord.user_id<>v_bot.id AND ord.price>=v_price*.97;
v_qty:=least(300::bigint,floor((10+random()*291)*(1+least(v_dev,.1)*10))::bigint,v_held,floor(v_depth)::bigint);
IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'sell','market',NULL,v_qty); END IF;
END IF;
FOR v_level IN 1..3 LOOP
v_ask:=round(v_price+v_step*v_level,4);
v_px:=CASE WHEN v_is_liquidity OR v_rev_dir='buy' THEN v_ask ELSE greatest(v_ask,round(v_cost*1.005,4)) END;
IF (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open')<3
AND NOT EXISTS (SELECT 1 FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open' AND ord.price=v_px) THEN
SELECT h.qty INTO v_held FROM public.holdings h WHERE h.user_id=v_bot.id AND h.stock_id=v_stock.id;
v_qty:=least(10::bigint+floor(random()*291)::bigint,coalesce(v_held,0));
IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'sell','limit',v_px,v_qty); END IF;
END IF;
END LOOP;
END IF;
END LOOP;
END LOOP;
END $function$;