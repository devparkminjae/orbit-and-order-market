CREATE INDEX IF NOT EXISTS orders_open_user_idx ON public.orders(user_id,stock_id,side) WHERE status='open';
CREATE OR REPLACE FUNCTION public._clear_ai_orders(p_bot uuid DEFAULT NULL,p_buy_only boolean DEFAULT false,p_before timestamptz DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
WITH cancelled AS (UPDATE public.orders ord SET status='cancelled' FROM public.accounts acc WHERE acc.id=ord.user_id AND acc.is_bot AND (p_bot IS NULL OR acc.id=p_bot) AND ord.status='open' AND (NOT p_buy_only OR ord.side='buy') AND (p_before IS NULL OR ord.created_at<p_before) RETURNING ord.user_id,ord.price,ord.remaining,ord.side)
UPDATE public.accounts acc SET cash=acc.cash+refund.amount FROM (SELECT user_id,sum(price*remaining) amount FROM cancelled WHERE side='buy' GROUP BY user_id) refund WHERE acc.id=refund.user_id;
-- Sell reservations are returned before cancellation, in the same transaction.
WITH restored AS (SELECT ord.user_id,ord.stock_id,sum(ord.remaining)::bigint qty FROM public.orders ord JOIN public.accounts acc ON acc.id=ord.user_id WHERE acc.is_bot AND (p_bot IS NULL OR acc.id=p_bot) AND ord.status='open' AND ord.side='sell' AND NOT p_buy_only AND (p_before IS NULL OR ord.created_at<p_before) GROUP BY ord.user_id,ord.stock_id)
UPDATE public.holdings h SET qty=h.qty+r.qty FROM restored r WHERE h.user_id=r.user_id AND h.stock_id=r.stock_id;
UPDATE public.orders ord SET status='cancelled' FROM public.accounts acc WHERE acc.id=ord.user_id AND acc.is_bot AND (p_bot IS NULL OR acc.id=p_bot) AND ord.status='open' AND ord.side='sell' AND NOT p_buy_only AND (p_before IS NULL OR ord.created_at<p_before);
END $$;
REVOKE ALL ON FUNCTION public._clear_ai_orders(uuid,boolean,timestamptz) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.admin_set_ai_count(p_count integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_missing integer; v_bot record;
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_count IS NULL OR p_count<10 OR p_count>100 THEN RAISE EXCEPTION 'count_must_be_10_to_100'; END IF;
PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
SELECT greatest(0,p_count-count(*)::integer) INTO v_missing FROM public.accounts acc WHERE acc.is_bot;
FOR i IN 1..v_missing LOOP INSERT INTO public.accounts(id,username,cash,is_bot,bot_active) VALUES(gen_random_uuid(),'AI '||gen_random_uuid()::text,50000,true,true); END LOOP;
FOR v_bot IN SELECT acc.id,row_number() OVER(ORDER BY acc.created_at,acc.id) n FROM public.accounts acc WHERE acc.is_bot LOOP
IF v_bot.n>p_count THEN PERFORM public._clear_ai_orders(v_bot.id); END IF;
UPDATE public.accounts acc SET bot_active=(v_bot.n<=p_count) WHERE acc.id=v_bot.id;
END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.admin_reset_ai_cash(p_cash numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count integer;
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_cash IS NULL OR p_cash NOT IN (5000,10000,50000) THEN RAISE EXCEPTION 'invalid_cash_reset'; END IF;
PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
PERFORM public._clear_ai_orders(NULL,true);
UPDATE public.accounts acc SET cash=p_cash WHERE acc.is_bot; GET DIAGNOSTICS v_count=ROW_COUNT;
RETURN jsonb_build_object('count',v_count,'cash_each',p_cash);
END $$;
CREATE FUNCTION public.admin_ai_list() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
RETURN (SELECT coalesce(jsonb_agg(row_to_json(t) ORDER BY t.created_at,t.id),'[]'::jsonb) FROM (
SELECT acc.id,acc.username,acc.bot_active,acc.created_at,acc.cash,
coalesce((SELECT sum(ord.price*ord.remaining) FROM public.orders ord WHERE ord.user_id=acc.id AND ord.status='open' AND ord.side='buy'),0) reserved_cash,
coalesce((SELECT sum(h.qty*s.last_price) FROM public.holdings h JOIN public.stocks s ON s.id=h.stock_id WHERE h.user_id=acc.id),0)+coalesce((SELECT sum(ord.remaining*s.last_price) FROM public.orders ord JOIN public.stocks s ON s.id=ord.stock_id WHERE ord.user_id=acc.id AND ord.status='open' AND ord.side='sell'),0) stock_value
FROM public.accounts acc WHERE acc.is_bot) t);
END $$;
CREATE FUNCTION public.admin_reset_one_ai(p_bot uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
IF NOT EXISTS(SELECT 1 FROM public.accounts acc WHERE acc.id=p_bot AND acc.is_bot) THEN RAISE EXCEPTION 'invalid_bot'; END IF;
PERFORM public._clear_ai_orders(p_bot,true);
UPDATE public.accounts acc SET cash=50000 WHERE acc.id=p_bot;
END $$;
CREATE FUNCTION public.admin_toggle_ai(p_bot uuid,p_active boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_active IS NULL THEN RAISE EXCEPTION 'invalid_active'; END IF;
PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
IF NOT EXISTS(SELECT 1 FROM public.accounts acc WHERE acc.id=p_bot AND acc.is_bot) THEN RAISE EXCEPTION 'invalid_bot'; END IF;
IF NOT p_active THEN PERFORM public._clear_ai_orders(p_bot); END IF;
UPDATE public.accounts acc SET bot_active=p_active WHERE acc.id=p_bot;
END $$;
CREATE FUNCTION public.ai_quote_step(p_price numeric) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT greatest(.0001,round(p_price*.02,4)) $$;
CREATE OR REPLACE FUNCTION public.bot_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_tick timestamptz; v_stock record; v_bot record; v_price numeric; v_step numeric; v_bid numeric; v_ask numeric; v_px numeric; v_held bigint; v_cash numeric; v_random double precision;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
UPDATE public.sim_meta m SET ts=now() WHERE m.k='bot_tick' AND m.ts<now()-interval '4 seconds' RETURNING m.ts INTO v_tick;
IF v_tick IS NULL THEN RETURN; END IF;
PERFORM public._clear_ai_orders(NULL,false,now()-interval '30 seconds');
FOR v_stock IN SELECT s.id FROM public.stocks s WHERE NOT s.delisted LOOP
FOR v_bot IN SELECT acc.id FROM public.accounts acc WHERE acc.is_bot AND acc.bot_active ORDER BY random() LOOP
SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=v_stock.id;
v_step:=public.ai_quote_step(v_price);
v_bid:=greatest(.0001,round((floor(v_price/v_step)-1)*v_step,4));
v_ask:=round((ceil(v_price/v_step)+1)*v_step,4);
v_random:=random();
SELECT acc.cash INTO v_cash FROM public.accounts acc WHERE acc.id=v_bot.id;
SELECT h.qty INTO v_held FROM public.holdings h WHERE h.user_id=v_bot.id AND h.stock_id=v_stock.id;
v_held:=coalesce(v_held,0);
-- Cross one quote step when trading; otherwise build a 50-share resting level.
v_px:=CASE WHEN v_random<.25 THEN v_ask ELSE v_bid END;
IF v_cash>=v_px*50 AND (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open')<3 THEN
PERFORM public._place_order(v_bot.id,v_stock.id,'buy','limit',v_px,50::bigint);
END IF;
v_px:=CASE WHEN v_random>=.25 AND v_random<.5 THEN v_bid ELSE v_ask END;
IF v_held>=50 AND (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open')<3 THEN
PERFORM public._place_order(v_bot.id,v_stock.id,'sell','limit',v_px,50::bigint);
END IF;
END LOOP; END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.admin_ai_list(),public.admin_reset_one_ai(uuid),public.admin_toggle_ai(uuid,boolean),public.ai_quote_step(numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_ai_list(),public.admin_reset_one_ai(uuid),public.admin_toggle_ai(uuid,boolean),public.ai_quote_step(numeric) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.admin_set_ai_count(integer),public.admin_reset_ai_cash(numeric),public.bot_tick() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_set_ai_count(integer),public.admin_reset_ai_cash(numeric),public.bot_tick() TO authenticated,service_role;