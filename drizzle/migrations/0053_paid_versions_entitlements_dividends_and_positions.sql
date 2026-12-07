CREATE OR REPLACE FUNCTION public._paid_plan_at(p_user uuid, p_at timestamptz)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN public.is_admin(p_user) THEN 'pro_plus' ELSE coalesce((
 SELECT p.plan FROM public.payments p WHERE p.user_id=p_user AND p.state='paid'
 AND p.entitlement_starts_at<=p_at AND p.entitlement_ends_at>p_at
 ORDER BY CASE p.plan WHEN 'pro_plus' THEN 2 ELSE 1 END DESC,p.entitlement_ends_at DESC LIMIT 1),'free') END
$$;
REVOKE ALL ON FUNCTION public._paid_plan_at(uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._paid_plan_at(uuid,timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.has_active_plan(_uid uuid,_required text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE _required WHEN 'pro' THEN public._paid_plan_at(_uid,now()) IN ('pro','pro_plus') WHEN 'pro_plus' THEN public._paid_plan_at(_uid,now())='pro_plus' ELSE false END
$$;
REVOKE ALL ON FUNCTION public.has_active_plan(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_active_plan(uuid,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public._sync_paid_plan(p_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_plan text; v_end timestamptz;
BEGIN
 SELECT p.plan,p.entitlement_ends_at INTO v_plan,v_end FROM public.payments p WHERE p.user_id=p_user AND p.state='paid' AND p.entitlement_starts_at<=now() AND p.entitlement_ends_at>now()
 ORDER BY CASE p.plan WHEN 'pro_plus' THEN 2 ELSE 1 END DESC,p.entitlement_ends_at DESC LIMIT 1;
 UPDATE public.accounts SET plan=coalesce(v_plan,'free'),plan_expires_at=v_end WHERE id=p_user AND (plan IS DISTINCT FROM coalesce(v_plan,'free') OR plan_expires_at IS DISTINCT FROM v_end);
END $$;
REVOKE ALL ON FUNCTION public._sync_paid_plan(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._sync_paid_plan(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.apply_payapp_feedback(p_payment uuid,p_mul_no text,p_state text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.payments; v_start timestamptz;
BEGIN
 IF p_state IS NULL OR p_state NOT IN ('paid','cancelled','requested') OR p_mul_no IS NULL OR length(p_mul_no)=0 THEN RAISE EXCEPTION 'invalid_payment_state'; END IF;
 SELECT * INTO p FROM public.payments WHERE id=p_payment FOR UPDATE;
 IF NOT FOUND OR (p.payapp_mul_no IS NOT NULL AND p.payapp_mul_no<>p_mul_no) THEN RAISE EXCEPTION 'payment_not_found'; END IF;
 PERFORM id FROM public.accounts WHERE id=p.user_id FOR UPDATE;
 IF p_state='paid' AND p.state IN ('creating','requested') THEN
  SELECT greatest(now(),coalesce(max(entitlement_ends_at),now())) INTO v_start FROM public.payments WHERE user_id=p.user_id AND state='paid' AND plan=p.plan AND entitlement_ends_at>now();
  UPDATE public.payments SET state='paid',payapp_mul_no=p_mul_no,entitlement_starts_at=v_start,entitlement_ends_at=v_start+interval '30 days',updated_at=now() WHERE id=p_payment;
 ELSIF p_state='cancelled' AND p.state<>'cancelled' THEN
  UPDATE public.payments SET state='cancelled',payapp_mul_no=p_mul_no,updated_at=now() WHERE id=p_payment;
 ELSIF p_state='requested' AND p.state='creating' THEN
  UPDATE public.payments SET state='requested',payapp_mul_no=p_mul_no,updated_at=now() WHERE id=p_payment;
 END IF;
 PERFORM public._sync_paid_plan(p.user_id);
END $$;
REVOKE ALL ON FUNCTION public.apply_payapp_feedback(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payapp_feedback(uuid,text,text) TO service_role;
CREATE TABLE public.daily_dividends (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
 dividend_date date NOT NULL,plan text NOT NULL CHECK(plan IN ('pro','pro_plus')),
 stock_value numeric NOT NULL CHECK(stock_value>=0),rate numeric NOT NULL CHECK(rate IN (.05,.10)),amount numeric NOT NULL CHECK(amount>=0),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(user_id,dividend_date)
);
GRANT SELECT ON public.daily_dividends TO authenticated;
GRANT ALL ON public.daily_dividends TO service_role;
ALTER TABLE public.daily_dividends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read own dividends" ON public.daily_dividends FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE OR REPLACE FUNCTION public.distribute_daily_dividends()
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_count bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(73492001);
 WITH share_values AS (
  SELECT v.user_id,sum(v.qty*s.last_price) AS value FROM (
   SELECT h.user_id,h.stock_id,h.qty FROM public.holdings h
   UNION ALL SELECT o.user_id,o.stock_id,o.remaining FROM public.orders o WHERE o.status='open' AND o.side='sell'
  ) v JOIN public.stocks s ON s.id=v.stock_id AND NOT s.delisted GROUP BY v.user_id
 ), eligible AS (
  SELECT a.id,public._paid_plan_at(a.id,now()) AS plan,coalesce(v.value,0) AS value FROM public.accounts a LEFT JOIN share_values v ON v.user_id=a.id WHERE NOT a.is_bot
 ), inserted AS (
  INSERT INTO public.daily_dividends(user_id,dividend_date,plan,stock_value,rate,amount)
  SELECT id,(now() AT TIME ZONE 'Asia/Seoul')::date,plan,value,CASE plan WHEN 'pro_plus' THEN .10 ELSE .05 END,round(value*CASE plan WHEN 'pro_plus' THEN .10 ELSE .05 END,4)
  FROM eligible WHERE plan IN ('pro','pro_plus') AND value>0 ON CONFLICT(user_id,dividend_date) DO NOTHING RETURNING user_id,amount
 ), credited AS (
  UPDATE public.accounts a SET cash=a.cash+i.amount FROM inserted i WHERE a.id=i.user_id RETURNING a.id
 ) SELECT count(*) INTO v_count FROM credited;
 RETURN v_count;
END $$;
REVOKE ALL ON FUNCTION public.distribute_daily_dividends() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.distribute_daily_dividends() TO service_role;
CREATE TABLE public.leveraged_positions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,stock_id uuid NOT NULL REFERENCES public.stocks(id),
 margin numeric NOT NULL CHECK(margin>=.01),multiplier integer NOT NULL CHECK(multiplier IN (2,3,5,10,-1)),entry_price numeric NOT NULL CHECK(entry_price>0),
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','closed','liquidated')),exit_price numeric,payout numeric,
 created_at timestamptz NOT NULL DEFAULT now(),closed_at timestamptz
);
GRANT SELECT ON public.leveraged_positions TO authenticated;
GRANT ALL ON public.leveraged_positions TO service_role;
ALTER TABLE public.leveraged_positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read own leveraged positions" ON public.leveraged_positions FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE INDEX leveraged_positions_open_stock_idx ON public.leveraged_positions(stock_id) WHERE state='open';
CREATE INDEX leveraged_positions_user_idx ON public.leveraged_positions(user_id,created_at DESC);
CREATE OR REPLACE FUNCTION public._leveraged_value(p_margin numeric,p_multiplier integer,p_entry numeric,p_current numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT greatest(0,round(p_margin*(1+p_multiplier*(p_current/p_entry-1)),4)) $$;
REVOKE ALL ON FUNCTION public._leveraged_value(numeric,integer,numeric,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._leveraged_value(numeric,integer,numeric,numeric) TO service_role;
CREATE OR REPLACE FUNCTION public.liquidate_leveraged_positions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.leveraged_positions SET state='liquidated',exit_price=NEW.last_price,payout=0,closed_at=now()
 WHERE stock_id=NEW.id AND state='open' AND public._leveraged_value(margin,multiplier,entry_price,NEW.last_price)<=0;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.liquidate_leveraged_positions() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER liquidate_on_matched_price AFTER UPDATE OF last_price ON public.stocks FOR EACH ROW WHEN(OLD.last_price IS DISTINCT FROM NEW.last_price) EXECUTE FUNCTION public.liquidate_leveraged_positions();
CREATE OR REPLACE FUNCTION public.open_leveraged_position(p_stock uuid,p_margin numeric,p_multiplier integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cash numeric; v_price numeric; v_id uuid; v_plan text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
 PERFORM pg_advisory_xact_lock(73492001);
 v_plan:=public._paid_plan_at(auth.uid(),now());
 IF p_multiplier IS NULL OR NOT ((v_plan='pro' AND p_multiplier IN (2,3)) OR (v_plan='pro_plus' AND p_multiplier IN (2,3,5,10,-1))) THEN RAISE EXCEPTION 'paid_plan_required'; END IF;
 IF p_margin IS NULL OR p_margin<.01 OR p_margin::text IN ('NaN','Infinity','-Infinity') OR p_margin<>round(p_margin,4) THEN RAISE EXCEPTION 'invalid_margin'; END IF;
 SELECT cash INTO v_cash FROM public.accounts WHERE id=auth.uid() AND NOT is_bot FOR UPDATE;
 IF v_cash IS NULL OR v_cash<p_margin THEN RAISE EXCEPTION 'insufficient_cash'; END IF;
 SELECT last_price INTO v_price FROM public.stocks WHERE id=p_stock AND NOT delisted;
 IF v_price IS NULL OR v_price<=0 THEN RAISE EXCEPTION 'stock_unavailable'; END IF;
 UPDATE public.accounts SET cash=cash-p_margin WHERE id=auth.uid();
 INSERT INTO public.leveraged_positions(user_id,stock_id,margin,multiplier,entry_price) VALUES(auth.uid(),p_stock,p_margin,p_multiplier,v_price) RETURNING id INTO v_id;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.open_leveraged_position(uuid,numeric,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.open_leveraged_position(uuid,numeric,integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.close_leveraged_position(p_position uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.leveraged_positions; v_price numeric; v_value numeric;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
 PERFORM pg_advisory_xact_lock(73492001);
 PERFORM id FROM public.accounts WHERE id=auth.uid() FOR UPDATE;
 SELECT * INTO p FROM public.leveraged_positions WHERE id=p_position AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'position_not_found'; END IF;
 IF p.state<>'open' THEN RETURN coalesce(p.payout,0); END IF;
 SELECT last_price INTO v_price FROM public.stocks WHERE id=p.stock_id;
 v_value:=public._leveraged_value(p.margin,p.multiplier,p.entry_price,v_price);
 UPDATE public.leveraged_positions SET state=CASE WHEN v_value=0 THEN 'liquidated' ELSE 'closed' END,exit_price=v_price,payout=v_value,closed_at=now() WHERE id=p.id;
 UPDATE public.accounts SET cash=cash+v_value WHERE id=auth.uid();
 RETURN v_value;
END $$;
REVOKE ALL ON FUNCTION public.close_leveraged_position(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.close_leveraged_position(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.premium_status()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
 PERFORM public._sync_paid_plan(auth.uid());
 SELECT jsonb_build_object('plan',public._paid_plan_at(a.id,now()),'expires_at',a.plan_expires_at,'administrator',public.is_admin(a.id),
 'dividend_total',coalesce((SELECT sum(amount) FROM public.daily_dividends WHERE user_id=a.id),0),
 'dividends',coalesce((SELECT jsonb_agg(d ORDER BY d.dividend_date DESC) FROM (SELECT dividend_date,plan,stock_value,rate,amount FROM public.daily_dividends WHERE user_id=a.id ORDER BY dividend_date DESC LIMIT 30) d),'[]'::jsonb),
 'positions',coalesce((SELECT jsonb_agg(p ORDER BY p.created_at DESC) FROM (
  SELECT l.id,l.stock_id,s.name AS stock_name,l.margin,l.multiplier,l.entry_price,l.state,l.created_at,l.closed_at,l.payout,s.last_price,
  CASE WHEN l.state='open' THEN public._leveraged_value(l.margin,l.multiplier,l.entry_price,s.last_price) ELSE coalesce(l.payout,0) END AS value
  FROM public.leveraged_positions l JOIN public.stocks s ON s.id=l.stock_id WHERE l.user_id=a.id AND (l.state='open' OR l.id IN (SELECT id FROM public.leveraged_positions WHERE user_id=a.id AND state<>'open' ORDER BY closed_at DESC LIMIT 20))
 ) p),'[]'::jsonb)) INTO v_result FROM public.accounts a WHERE a.id=auth.uid();
 IF v_result IS NULL THEN RAISE EXCEPTION 'account_missing'; END IF;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.premium_status() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.premium_status() TO authenticated,service_role;
DO $company_access$
DECLARE sig text; f text;
BEGIN
 FOREACH sig IN ARRAY ARRAY['public.found_company(text,text)','public.produce_product(text,bigint)','public.sell_product(text,bigint,numeric)','public.list_company(numeric,bigint,text)'] LOOP
  f:=pg_get_functiondef(sig::regprocedure);
  f:=replace(f,'NOT public.is_admin(auth.uid())','NOT public.has_active_plan(auth.uid(),''pro_plus'')');
  IF position('has_active_plan' IN f)=0 THEN RAISE EXCEPTION 'company_plan_patch_failed'; END IF;
  EXECUTE f;
 END LOOP;
END $company_access$;
CREATE OR REPLACE FUNCTION public.player_wealth_leaderboard_with_country()
RETURNS TABLE(rank bigint,username text,cash numeric,reserved_cash numeric,stock_value numeric,total_wealth numeric,is_self boolean,country text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
 RETURN QUERY WITH buy_reserves AS (
 SELECT o.user_id,sum(o.price*o.remaining+o.fee_reserved) AS value FROM public.orders o WHERE o.status='open' AND o.side='buy' GROUP BY o.user_id
 ), share_values AS (
 SELECT v.user_id,sum(v.qty*s.last_price) AS value FROM (SELECT h.user_id,h.stock_id,h.qty FROM public.holdings h UNION ALL SELECT o.user_id,o.stock_id,o.remaining FROM public.orders o WHERE o.status='open' AND o.side='sell') v JOIN public.stocks s ON s.id=v.stock_id GROUP BY v.user_id
 ), leveraged AS (
 SELECT l.user_id,sum(public._leveraged_value(l.margin,l.multiplier,l.entry_price,s.last_price)) AS value FROM public.leveraged_positions l JOIN public.stocks s ON s.id=l.stock_id WHERE l.state='open' GROUP BY l.user_id
 ), wealth AS (
 SELECT a.id,a.username,a.country,a.cash,coalesce(b.value,0) AS reserved_cash,coalesce(v.value,0)+coalesce(l.value,0) AS stock_value,a.cash+coalesce(b.value,0)+coalesce(v.value,0)+coalesce(l.value,0) AS total_wealth
 FROM public.accounts a LEFT JOIN buy_reserves b ON b.user_id=a.id LEFT JOIN share_values v ON v.user_id=a.id LEFT JOIN leveraged l ON l.user_id=a.id WHERE NOT a.is_bot
 ) SELECT dense_rank() OVER(ORDER BY w.total_wealth DESC),w.username,CASE WHEN w.id=auth.uid() THEN w.cash END,CASE WHEN w.id=auth.uid() THEN w.reserved_cash END,CASE WHEN w.id=auth.uid() THEN w.stock_value END,round(w.total_wealth,-1),w.id=auth.uid(),w.country FROM wealth w ORDER BY w.total_wealth DESC,w.username,w.id;
END $$;