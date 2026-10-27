ALTER TABLE public.accounts ADD COLUMN bot_active boolean NOT NULL DEFAULT true;
CREATE FUNCTION public.ai_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT jsonb_build_object('active_count',count(*) FILTER(WHERE bot_active),'total_count',count(*)) FROM public.accounts WHERE is_bot $$;
CREATE FUNCTION public.admin_ai_status() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF; RETURN (SELECT jsonb_build_object('active_count',count(*) FILTER(WHERE bot_active),'total_count',count(*),'cash',coalesce(sum(cash),0)) FROM public.accounts WHERE is_bot); END $$;
CREATE FUNCTION public.admin_set_ai_count(p_count integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE b record; o record; missing integer; BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_count IS NULL OR p_count<10 OR p_count>100 THEN RAISE EXCEPTION 'count_must_be_10_to_100'; END IF;
PERFORM k FROM public.sim_meta WHERE k='bot_tick' FOR UPDATE;
SELECT greatest(0,p_count-count(*)::integer) INTO missing FROM public.accounts WHERE is_bot;
FOR i IN 1..missing LOOP INSERT INTO public.accounts(id,username,cash,is_bot,bot_active) VALUES(gen_random_uuid(),'AI '||gen_random_uuid()::text,5000,true,true); END LOOP;
FOR b IN SELECT id,row_number() OVER(ORDER BY created_at,id) AS n FROM public.accounts WHERE is_bot LOOP
IF b.n>p_count THEN FOR o IN SELECT id,user_id FROM public.orders WHERE user_id=b.id AND status='open' ORDER BY id LOOP PERFORM public._cancel_order(o.id,o.user_id); END LOOP; END IF;
UPDATE public.accounts SET bot_active=(b.n<=p_count) WHERE id=b.id; END LOOP; END $$;
CREATE FUNCTION public.admin_reset_ai_cash(p_cash numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE o record; affected integer; BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_cash IS NULL OR p_cash NOT IN (5000,10000,50000) THEN RAISE EXCEPTION 'invalid_cash_reset'; END IF;
PERFORM k FROM public.sim_meta WHERE k='bot_tick' FOR UPDATE;
FOR o IN SELECT o.id,o.user_id FROM public.orders o JOIN public.accounts a ON a.id=o.user_id WHERE a.is_bot AND o.status='open' AND o.side='buy' ORDER BY o.id LOOP PERFORM public._cancel_order(o.id,o.user_id); END LOOP;
UPDATE public.accounts SET cash=p_cash WHERE is_bot; GET DIAGNOSTICS affected=ROW_COUNT;
RETURN jsonb_build_object('count',affected,'cash_each',p_cash); END $$;
CREATE OR REPLACE FUNCTION public.bot_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record; b record; v_last timestamptz; px numeric; q bigint; r float; held bigint; o record; cash numeric;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
UPDATE public.sim_meta SET ts=now() WHERE k='bot_tick' AND ts<now()-interval '4 seconds' RETURNING ts INTO v_last;
IF v_last IS NULL THEN RETURN; END IF;
FOR o IN SELECT id,user_id FROM public.orders WHERE status='open' AND created_at<now()-interval '3 minutes' AND user_id IN(SELECT id FROM public.accounts WHERE is_bot) LOOP PERFORM public._cancel_order(o.id,o.user_id); END LOOP;
FOR s IN SELECT id,last_price FROM public.stocks WHERE NOT delisted LOOP
FOR b IN SELECT id,username FROM public.accounts WHERE is_bot AND bot_active ORDER BY random() LOOP
r:=random(); SELECT coalesce(qty,0) INTO held FROM public.holdings WHERE user_id=b.id AND stock_id=s.id; held:=coalesce(held,0); SELECT a.cash INTO cash FROM public.accounts a WHERE a.id=b.id;
BEGIN
IF b.username='AI Alpha' THEN
IF r<.55 THEN px:=greatest(.0001,round(s.last_price*(1+(random()*.03-.01)),4)); q:=greatest(1,floor(cash*.02/px))::bigint; IF cash>=px*q THEN PERFORM public._place_order(b.id,s.id,'buy','limit',px,q); END IF;
ELSIF held>0 THEN px:=greatest(.0001,round(s.last_price*(1+(random()*.03-.005)),4)); PERFORM public._place_order(b.id,s.id,'sell','limit',px,greatest(1,held/4)); END IF;
ELSIF b.username='AI Beta' OR b.username LIKE 'AI %-%' THEN
px:=greatest(.0001,round(s.last_price*(1-random()*.015),4)); q:=greatest(1,floor(cash*.01/px))::bigint; IF cash>=px*q THEN PERFORM public._place_order(b.id,s.id,'buy','limit',px,q); END IF;
IF held>0 THEN PERFORM public._place_order(b.id,s.id,'sell','limit',greatest(.0001,round(s.last_price*(1+random()*.015),4)),greatest(1,held/5)); END IF;
ELSE
IF r<.25 AND held>0 THEN PERFORM public._place_order(b.id,s.id,'sell','market',NULL,greatest(1,held/6));
ELSIF r<.5 THEN q:=greatest(1,floor(cash*.01/s.last_price))::bigint; PERFORM public._place_order(b.id,s.id,'buy','market',NULL,q);
ELSIF r<.75 THEN px:=greatest(.0001,round(s.last_price*(1+(random()*.04-.02)),4)); q:=greatest(1,floor(cash*.015/px))::bigint; IF cash>=px*q THEN PERFORM public._place_order(b.id,s.id,'buy','limit',px,q); END IF;
ELSIF held>0 THEN PERFORM public._place_order(b.id,s.id,'sell','limit',greatest(.0001,round(s.last_price*(1+(random()*.04-.01)),4)),greatest(1,held/4)); END IF;
END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END; END LOOP; END LOOP; END $$;
REVOKE ALL ON FUNCTION public.ai_status(),public.admin_ai_status(),public.admin_set_ai_count(integer),public.admin_reset_ai_cash(numeric),public.bot_tick() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ai_status(),public.admin_ai_status(),public.admin_set_ai_count(integer),public.admin_reset_ai_cash(numeric),public.bot_tick() TO authenticated,service_role;