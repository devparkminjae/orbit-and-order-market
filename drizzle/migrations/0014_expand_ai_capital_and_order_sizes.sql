CREATE OR REPLACE FUNCTION public.admin_set_ai_count(p_count integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_missing integer; v_bot record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_count IS NULL OR p_count<10 OR p_count>100 THEN RAISE EXCEPTION 'count_must_be_10_to_100'; END IF;
 PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
 SELECT greatest(0,p_count-count(*)::integer) INTO v_missing FROM public.accounts acc WHERE acc.is_bot;
 FOR i IN 1..v_missing LOOP
  INSERT INTO public.accounts(id,username,cash,is_bot,bot_active) VALUES(gen_random_uuid(),'AI '||gen_random_uuid()::text,200000,true,true);
 END LOOP;
 FOR v_bot IN SELECT acc.id,row_number() OVER(ORDER BY acc.created_at,acc.id) n FROM public.accounts acc WHERE acc.is_bot LOOP
  IF v_bot.n>p_count THEN PERFORM public._clear_ai_orders(v_bot.id); END IF;
  UPDATE public.accounts acc SET bot_active=(v_bot.n<=p_count) WHERE acc.id=v_bot.id;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.admin_reset_ai_cash(p_cash numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_cash IS NULL OR p_cash NOT IN (5000,10000,200000) THEN RAISE EXCEPTION 'invalid_cash_reset'; END IF;
 PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
 PERFORM public._clear_ai_orders(NULL,true);
 UPDATE public.accounts acc SET cash=p_cash WHERE acc.is_bot;
 GET DIAGNOSTICS v_count=ROW_COUNT;
 RETURN jsonb_build_object('count',v_count,'cash_each',p_cash);
END $$;
CREATE OR REPLACE FUNCTION public.admin_reset_one_ai(p_bot uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
 PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.accounts acc WHERE acc.id=p_bot AND acc.is_bot) THEN RAISE EXCEPTION 'invalid_bot'; END IF;
 PERFORM public._clear_ai_orders(p_bot,true);
 UPDATE public.accounts acc SET cash=200000 WHERE acc.id=p_bot;
END $$;
CREATE OR REPLACE FUNCTION public.ai_quote_step(p_price numeric) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT greatest(.0001,round(p_price*.005,4)) $$;
CREATE OR REPLACE FUNCTION public.bot_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 v_tick timestamptz;
 v_stock record;
 v_bot record;
 v_order record;
 v_signal text;
 v_bias text;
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
 v_buy_market boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
 UPDATE public.sim_meta m SET ts=now() WHERE m.k='bot_tick' AND m.ts<now()-interval '4 seconds' RETURNING m.ts INTO v_tick;
 IF v_tick IS NULL THEN RETURN; END IF;
 PERFORM public._clear_ai_orders(NULL,false,now()-interval '30 seconds');
 SELECT count(*)::integer INTO v_stock_count FROM public.stocks s WHERE NOT s.delisted;
 FOR v_stock IN SELECT s.id FROM public.stocks s WHERE NOT s.delisted LOOP
  SELECT i.sentiment INTO v_signal FROM public.news_stock_impacts i JOIN public.news n ON n.id=i.news_id WHERE i.stock_id=v_stock.id AND n.created_at>now()-interval '5 days' ORDER BY n.created_at DESC,n.id DESC LIMIT 1;
  SELECT tr.price INTO v_previous FROM public.trades tr WHERE tr.stock_id=v_stock.id ORDER BY tr.created_at DESC,tr.id DESC OFFSET 1 LIMIT 1;
  SELECT avg(r.price) INTO v_reference FROM (SELECT tr.price FROM public.trades tr WHERE tr.stock_id=v_stock.id ORDER BY tr.created_at DESC,tr.id DESC LIMIT 20) r;
  FOR v_bot IN
   SELECT acc.id,row_number() OVER(ORDER BY CASE WHEN acc.cash>=(SELECT s.last_price FROM public.stocks s WHERE s.id=v_stock.id)*10*greatest(v_stock_count,1) THEN 0 ELSE 1 END,acc.cash DESC,acc.id) AS liquidity_rank
   FROM public.accounts acc WHERE acc.is_bot AND acc.bot_active ORDER BY random()
  LOOP
   SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=v_stock.id;
   v_step:=public.ai_quote_step(v_price);
   v_bias:=CASE WHEN v_bot.liquidity_rank<=2 THEN 'both' ELSE public.ai_trade_bias(v_price,v_previous,v_reference,v_signal) END;
   FOR v_order IN SELECT ord.id FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.status='open' AND v_bot.liquidity_rank>2 AND ((v_bias='buy' AND ord.side='sell') OR (v_bias='sell' AND ord.side='buy')) ORDER BY ord.id LOOP
    PERFORM public._cancel_order(v_order.id,v_bot.id);
   END LOOP;
   SELECT acc.cash INTO v_cash FROM public.accounts acc WHERE acc.id=v_bot.id;
   SELECT h.qty,h.avg_cost INTO v_held,v_cost FROM public.holdings h WHERE h.user_id=v_bot.id AND h.stock_id=v_stock.id;
   v_held:=coalesce(v_held,0);
   v_cost:=coalesce(v_cost,0);
   SELECT min(ord.price) FILTER(WHERE ord.side='sell'),max(ord.price) FILTER(WHERE ord.side='buy') INTO v_best_ask,v_best_bid FROM public.orders ord WHERE ord.stock_id=v_stock.id AND ord.status='open' AND ord.user_id<>v_bot.id;
   IF v_bias IN ('buy','both') THEN
    v_buy_market:=v_best_ask IS NOT NULL AND (v_bot.liquidity_rank<=2 OR (v_signal='positive' AND v_bot.liquidity_rank=3) OR (coalesce(v_signal,'neutral')='neutral' AND v_bias='buy' AND random()<.35));
    IF v_buy_market THEN
     v_qty:=least(10::bigint+floor(random()*991)::bigint,floor((v_cash/greatest(v_stock_count,1))/v_best_ask)::bigint);
     IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'buy','market',NULL,v_qty); END IF;
    END IF;
    FOR v_level IN 1..3 LOOP
     v_bid:=greatest(.0001,round(v_price-v_step*v_level,4));
     IF (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open')<3
      AND NOT EXISTS (SELECT 1 FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open' AND ord.price=v_bid) THEN
      SELECT acc.cash INTO v_cash FROM public.accounts acc WHERE acc.id=v_bot.id;
      v_qty:=least(10::bigint+floor(random()*991)::bigint,floor((v_cash/greatest(v_stock_count,1))/v_bid)::bigint);
      IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'buy','limit',v_bid,v_qty); END IF;
     END IF;
    END LOOP;
   END IF;
   IF v_bias IN ('sell','both') THEN
    FOR v_level IN 1..3 LOOP
     v_ask:=round(v_price+v_step*v_level,4);
     v_px:=CASE
      WHEN v_signal='negative' AND v_bot.liquidity_rank=3 AND v_level=1 AND v_best_bid IS NOT NULL THEN v_best_bid
      WHEN v_bot.liquidity_rank<=2 THEN v_ask
      ELSE greatest(v_ask,round(v_cost*1.005,4))
     END;
     IF (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open')<3
      AND NOT EXISTS (SELECT 1 FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open' AND ord.price=v_px) THEN
      SELECT h.qty INTO v_held FROM public.holdings h WHERE h.user_id=v_bot.id AND h.stock_id=v_stock.id;
      v_qty:=least(10::bigint+floor(random()*991)::bigint,coalesce(v_held,0));
      IF v_qty>=10 THEN PERFORM public._place_order(v_bot.id,v_stock.id,'sell','limit',v_px,v_qty); END IF;
     END IF;
    END LOOP;
   END IF;
  END LOOP;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.admin_set_ai_count(integer),public.admin_reset_ai_cash(numeric),public.admin_reset_one_ai(uuid),public.ai_quote_step(numeric),public.bot_tick() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_ai_count(integer),public.admin_reset_ai_cash(numeric),public.admin_reset_one_ai(uuid),public.ai_quote_step(numeric),public.bot_tick() TO authenticated,service_role;