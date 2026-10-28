CREATE OR REPLACE FUNCTION public.bot_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record; b record; v_last timestamptz; px numeric; q bigint; r float; held bigint; o record; cash numeric;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
UPDATE public.sim_meta SET ts=now() WHERE k='bot_tick' AND ts<now()-interval '4 seconds' RETURNING ts INTO v_last;
IF v_last IS NULL THEN RETURN; END IF;
FOR o IN SELECT id,user_id FROM public.orders WHERE status='open' AND created_at<now()-interval '3 minutes' AND user_id IN(SELECT id FROM public.accounts WHERE is_bot) LOOP PERFORM public._cancel_order(o.id,o.user_id); END LOOP;
FOR s IN SELECT id,last_price FROM public.stocks WHERE NOT delisted LOOP
FOR b IN SELECT id,username FROM public.accounts WHERE is_bot AND bot_active ORDER BY random() LOOP
SELECT last_price INTO px FROM public.stocks WHERE id=s.id; s.last_price:=px;
r:=random(); SELECT coalesce(qty,0) INTO held FROM public.holdings WHERE user_id=b.id AND stock_id=s.id; held:=coalesce(held,0); SELECT a.cash INTO cash FROM public.accounts a WHERE a.id=b.id;
BEGIN
IF r<.3 THEN
  q:=greatest(1,floor(cash*(.005+random()*.01)/s.last_price))::bigint; PERFORM public._place_order(b.id,s.id,'buy','market',NULL,q);
ELSIF r<.55 AND held>0 THEN
  PERFORM public._place_order(b.id,s.id,'sell','market',NULL,greatest(1,ceil(held*(.05+random()*.1)))::bigint);
ELSE
  px:=greatest(.0001,round(s.last_price*(1-random()*.01),4)); q:=greatest(1,floor(cash*.01/px))::bigint;
  IF cash>=px*q THEN PERFORM public._place_order(b.id,s.id,'buy','limit',px,q); END IF;
  IF held>0 THEN PERFORM public._place_order(b.id,s.id,'sell','limit',greatest(.0001,round(s.last_price*(1+random()*.01),4)),greatest(1,held/5)); END IF;
END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END; END LOOP; END LOOP; END $$;
REVOKE ALL ON FUNCTION public.bot_tick() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bot_tick() TO authenticated,service_role;