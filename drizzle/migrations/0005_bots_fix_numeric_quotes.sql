CREATE OR REPLACE FUNCTION public.bot_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record; b record; v_last timestamptz; lp numeric; px numeric; q bigint; r float; held bigint; o record; cash numeric;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
UPDATE public.sim_meta SET ts=now() WHERE k='bot_tick' AND ts<now()-interval '4 seconds' RETURNING ts INTO v_last;
IF v_last IS NULL THEN RETURN; END IF;
FOR o IN SELECT id,user_id FROM public.orders WHERE status='open' AND created_at<now()-interval '2 minutes' AND user_id IN(SELECT id FROM public.accounts WHERE is_bot) LOOP PERFORM public._cancel_order(o.id,o.user_id); END LOOP;
FOR s IN SELECT id FROM public.stocks WHERE NOT delisted LOOP
FOR b IN SELECT id FROM public.accounts WHERE is_bot AND bot_active ORDER BY random() LOOP
BEGIN
SELECT last_price INTO lp FROM public.stocks WHERE id=s.id;
r:=random(); SELECT coalesce(qty,0) INTO held FROM public.holdings WHERE user_id=b.id AND stock_id=s.id; held:=coalesce(held,0);
SELECT a.cash INTO cash FROM public.accounts a WHERE a.id=b.id;
IF r<.2 THEN
  -- small market buy, only against asks within 3% of last price
  px:=round(lp*1.03,4); q:=greatest(1,floor(cash*(.003+random()*.007)/px))::bigint;
  IF cash>=px*q THEN PERFORM public._place_order(b.id,s.id,'buy','limit',px,q); END IF;
ELSIF r<.4 AND held>0 THEN
  px:=greatest(.0001,round(lp*0.97,4));
  PERFORM public._place_order(b.id,s.id,'sell','limit',px,greatest(1,ceil(held*(.03+random()*.07)))::bigint);
ELSE
  px:=greatest(.0001,round(lp*(1-(random()*.015)::numeric),4)); q:=greatest(1,floor(cash*.01/px))::bigint;
  IF cash>=px*q THEN PERFORM public._place_order(b.id,s.id,'buy','limit',px,q); END IF;
  IF held>0 THEN PERFORM public._place_order(b.id,s.id,'sell','limit',greatest(.0001,round(lp*(1+(random()*.015)::numeric),4)),greatest(1,held/5)); END IF;
END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END; END LOOP; END LOOP; END $$;
REVOKE ALL ON FUNCTION public.bot_tick() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bot_tick() TO authenticated,service_role;