ALTER TABLE public.orders ADD COLUMN fee_reserved numeric NOT NULL DEFAULT 0;
ALTER TABLE public.trades ADD COLUMN buyer_fee numeric NOT NULL DEFAULT 0;
CREATE TABLE public.stock_managers (stock_id uuid PRIMARY KEY REFERENCES public.stocks(id), manager_id uuid NOT NULL);
GRANT SELECT ON public.stock_managers TO authenticated;
GRANT ALL ON public.stock_managers TO service_role;
ALTER TABLE public.stock_managers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators read stock assignments" ON public.stock_managers FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
CREATE TABLE public.cash_transfers (id uuid PRIMARY KEY, sender_id uuid NOT NULL, recipient_id uuid NOT NULL, sender_name text NOT NULL, recipient_name text NOT NULL, amount numeric NOT NULL, kind text NOT NULL CHECK(kind IN ('donation','government')), created_at timestamptz NOT NULL DEFAULT now(), CHECK(amount>0 AND amount<>'NaN'::numeric));
GRANT SELECT ON public.cash_transfers TO authenticated;
GRANT ALL ON public.cash_transfers TO service_role;
ALTER TABLE public.cash_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read their transfers" ON public.cash_transfers FOR SELECT TO authenticated USING (sender_id=auth.uid() OR recipient_id=auth.uid());
CREATE INDEX cash_transfers_recipient_time ON public.cash_transfers(recipient_id,created_at DESC);
CREATE INDEX cash_transfers_sender_time ON public.cash_transfers(sender_id,created_at DESC);
CREATE INDEX orders_open_book_time ON public.orders(stock_id,side,price,created_at,id) WHERE status='open';
CREATE INDEX orders_open_expiry ON public.orders(created_at) WHERE status='open';

CREATE FUNCTION public.assign_stock_manager(p_stock uuid,p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.stocks WHERE id=p_stock) OR NOT EXISTS(SELECT 1 FROM public.accounts WHERE id=p_user AND NOT is_bot) THEN RAISE EXCEPTION 'invalid_account_or_stock'; END IF;
 INSERT INTO public.stock_managers(stock_id,manager_id) VALUES(p_stock,p_user) ON CONFLICT(stock_id) DO UPDATE SET manager_id=excluded.manager_id;
END $$;
REVOKE ALL ON FUNCTION public.assign_stock_manager(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assign_stock_manager(uuid,uuid) TO authenticated;

CREATE FUNCTION public._distribute_buyer_fee(p_stock uuid,p_fee numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_admin uuid; v_manager uuid;
BEGIN
 SELECT a.id INTO v_admin FROM public.accounts a JOIN public.user_roles r ON r.user_id=a.id AND r.role='admin' WHERE NOT a.is_bot ORDER BY a.created_at,a.id LIMIT 1;
 SELECT coalesce(m.manager_id,s.owner_id) INTO v_manager FROM public.stocks s LEFT JOIN public.stock_managers m ON m.stock_id=s.id WHERE s.id=p_stock;
 IF v_admin IS NULL THEN RAISE EXCEPTION 'commission_administrator_missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.accounts WHERE id=v_manager AND NOT is_bot) THEN v_manager:=v_admin; END IF;
 UPDATE public.accounts SET cash=cash+CASE WHEN id=v_admin THEN p_fee*.9 ELSE 0 END+CASE WHEN id=v_manager THEN p_fee*.1 ELSE 0 END WHERE id IN (v_admin,v_manager);
END $$;
REVOKE ALL ON FUNCTION public._distribute_buyer_fee(uuid,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._distribute_buyer_fee(uuid,numeric) TO service_role;

CREATE FUNCTION public.donate_cash(p_recipient text,p_amount numeric,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_sender public.accounts; v_recipient public.accounts; v_previous public.cash_transfers; v_kind text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
 IF p_request IS NULL OR p_amount IS NULL OR p_amount='NaN'::numeric OR p_amount='Infinity'::numeric OR p_amount='-Infinity'::numeric OR p_amount<=0 OR p_amount<>round(p_amount,2) THEN RAISE EXCEPTION 'invalid_amount'; END IF;
 PERFORM pg_advisory_xact_lock(73492001);
 SELECT * INTO v_previous FROM public.cash_transfers WHERE id=p_request;
 IF FOUND THEN
  IF v_previous.sender_id<>auth.uid() OR v_previous.recipient_name<>p_recipient OR v_previous.amount<>p_amount THEN RAISE EXCEPTION 'request_conflict'; END IF;
  RETURN jsonb_build_object('amount',v_previous.amount,'kind',v_previous.kind);
 END IF;
 SELECT * INTO v_sender FROM public.accounts WHERE id=auth.uid() AND NOT is_bot FOR UPDATE;
 SELECT * INTO v_recipient FROM public.accounts WHERE username=p_recipient AND NOT is_bot FOR UPDATE;
 IF v_sender.id IS NULL OR v_recipient.id IS NULL OR v_sender.id=v_recipient.id THEN RAISE EXCEPTION 'invalid_recipient'; END IF;
 IF v_sender.cash<p_amount THEN RAISE EXCEPTION 'insufficient cash'; END IF;
 v_kind:=CASE WHEN public.is_admin(auth.uid()) THEN 'government' ELSE 'donation' END;
 UPDATE public.accounts SET cash=cash-p_amount WHERE id=v_sender.id;
 UPDATE public.accounts SET cash=cash+p_amount WHERE id=v_recipient.id;
 INSERT INTO public.cash_transfers(id,sender_id,recipient_id,sender_name,recipient_name,amount,kind) VALUES(p_request,v_sender.id,v_recipient.id,v_sender.username,v_recipient.username,p_amount,v_kind);
 RETURN jsonb_build_object('amount',p_amount,'kind',v_kind);
END $$;
REVOKE ALL ON FUNCTION public.donate_cash(text,numeric,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.donate_cash(text,numeric,uuid) TO authenticated;

DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public._place_order(uuid,uuid,text,text,numeric,bigint)'::regprocedure);
 f:=replace(f,'v_filled_orders uuid[] := ''{}''; v_ai boolean; v_control_reference numeric;','v_filled_orders uuid[] := ''{}''; v_ai boolean; v_control_reference numeric; v_fee_unit numeric; v_reserved_part numeric;');
 f:=replace(f,'IF p_qty IS NULL','PERFORM pg_advisory_xact_lock(73492001); IF p_qty IS NULL');
 f:=replace(f,'IF v_cash < p_price * p_qty','IF v_cash < p_price * p_qty * 1.001');
 f:=replace(f,'cash = cash - p_price * p_qty','cash = cash - p_price * p_qty * 1.001');
 f:=replace(f,'floor(v_cash / v_px)::bigint','floor(v_cash / (v_px * 1.001))::bigint');
 f:=replace(f,'cash = cash - v_px * v_fill','cash = cash - v_px * v_fill * 1.001');
 f:=replace(f,'cash = cash + (p_price - v_px) * v_fill','cash = cash + (p_price - v_px) * v_fill * 1.001');
 f:=replace(f,'INSERT INTO trades(stock_id, price, qty, buyer_id, seller_id) VALUES (p_stock, v_px, v_fill, p_user, o.user_id);','PERFORM public._distribute_buyer_fee(p_stock,v_px*v_fill*.001); INSERT INTO trades(stock_id, price, qty, buyer_id, seller_id,buyer_fee) VALUES (p_stock, v_px, v_fill, p_user, o.user_id,v_px*v_fill*.001);');
 f:=replace(f,'UPDATE accounts SET cash = cash + v_px * v_fill WHERE id = p_user;', 'v_fee_unit:=greatest(0,v_px*.001-o.fee_reserved/o.remaining); IF v_fee_unit>0 THEN SELECT cash INTO v_cash FROM public.accounts WHERE id=o.user_id; v_fill:=least(v_fill,floor(v_cash/v_fee_unit)::bigint); END IF; IF v_fill<=0 THEN CONTINUE; END IF; v_reserved_part:=o.fee_reserved*v_fill/o.remaining; UPDATE public.accounts SET cash=cash-v_fee_unit*v_fill WHERE id=o.user_id; UPDATE public.orders SET fee_reserved=greatest(0,fee_reserved-v_reserved_part) WHERE id=o.id; UPDATE accounts SET cash = cash + v_px * v_fill WHERE id = p_user;');
 f:=replace(f,'INSERT INTO trades(stock_id, price, qty, buyer_id, seller_id) VALUES (p_stock, v_px, v_fill, o.user_id, p_user);','PERFORM public._distribute_buyer_fee(p_stock,v_px*v_fill*.001); INSERT INTO trades(stock_id, price, qty, buyer_id, seller_id,buyer_fee) VALUES (p_stock, v_px, v_fill, o.user_id, p_user,v_px*vfill*.001);');
 f:=replace(f,'v_px*vfill','v_px*v_fill');
 f:=replace(f,'INSERT INTO orders(user_id, stock_id, side, price, qty, remaining) VALUES (p_user, p_stock, p_side, p_price, p_qty, v_rem);','INSERT INTO orders(user_id, stock_id, side, price, qty, remaining,fee_reserved) VALUES (p_user, p_stock, p_side, p_price, p_qty, v_rem,CASE WHEN p_side=''buy'' THEN p_price*v_rem*.001 ELSE 0 END);');
 f:=replace(f,'''filled'', v_filled, ''value'', v_spent,','''filled'', v_filled, ''value'', v_spent, ''fee'', CASE WHEN p_side=''buy'' THEN v_spent*.001 ELSE 0 END,');
 IF position('1.001' in f)=0 OR position('v_fee_unit:=' in f)=0 THEN RAISE EXCEPTION 'fee_patch_failed'; END IF;
 EXECUTE f;
 f:=pg_get_functiondef('public._cancel_order(uuid,uuid)'::regprocedure);
 f:=replace(f,'cash + o.price * o.remaining','cash + o.price * o.remaining + o.fee_reserved');
 EXECUTE f;
 f:=pg_get_functiondef('public._clear_ai_orders(uuid,boolean,timestamptz)'::regprocedure);
 f:=replace(f,'RETURNING ord.user_id,ord.price,ord.remaining','RETURNING ord.user_id,ord.price,ord.remaining,ord.fee_reserved');
 f:=replace(f,'sum(price*remaining)','sum(price*remaining+fee_reserved)');
 EXECUTE f;
 f:=pg_get_functiondef('public.admin_ai_list()'::regprocedure);
 f:=replace(f,'sum(ord.price*ord.remaining)','sum(ord.price*ord.remaining+ord.fee_reserved)'); EXECUTE f;
 f:=pg_get_functiondef('public.player_wealth_leaderboard_with_country()'::regprocedure);
 f:=replace(f,'sum(o.price * o.remaining)','sum(o.price * o.remaining + o.fee_reserved)');
 f:=replace(f,'WHERE o.status = ''open'' AND o.side = ''buy''','WHERE o.status = ''open'' AND o.side = ''buy'' AND EXISTS(SELECT 1 FROM public.accounts a WHERE a.id=o.user_id AND NOT a.is_bot)');
 f:=replace(f,'JOIN public.stocks s ON s.id = v.stock_id GROUP BY v.user_id','JOIN public.stocks s ON s.id = v.stock_id WHERE EXISTS(SELECT 1 FROM public.accounts a WHERE a.id=v.user_id AND NOT a.is_bot) GROUP BY v.user_id');
 EXECUTE f;
 f:=pg_get_functiondef('public.bot_tick()'::regprocedure);
 f:=replace(f,'UPDATE public.sim_meta m SET ts=now()', 'IF NOT pg_try_advisory_xact_lock(73492001) THEN RETURN; END IF; BEGIN PERFORM k FROM public.sim_meta WHERE k=''bot_tick'' FOR UPDATE NOWAIT; EXCEPTION WHEN lock_not_available THEN RETURN; END; UPDATE public.sim_meta m SET ts=now()');
 f:=replace(f,'FOR v_bot IN SELECT acc.id,row_number() OVER(ORDER BY acc.id) AS bot_rank FROM public.accounts acc WHERE acc.is_bot AND acc.bot_active ORDER BY random() LOOP','FOR v_bot IN SELECT pool.id,pool.bot_rank FROM (SELECT acc.id,row_number() OVER(ORDER BY acc.id) AS bot_rank,count(*) OVER() AS bot_count FROM public.accounts acc WHERE acc.is_bot AND acc.bot_active) pool WHERE (floor((pool.bot_rank-1)/2)::integer%greatest(v_stock_count,1))+1=v_stock.stock_rank OR mod(pool.bot_rank+floor(extract(epoch FROM now())/5)::bigint,pool.bot_count)<4 ORDER BY random() LOOP');
 f:=replace(f,'sum(o.price*o.remaining)','sum(o.price*o.remaining+o.fee_reserved)');
 f:=replace(f,'/v_best_ask)::bigint','/(v_best_ask*1.001))::bigint');
 f:=replace(f,'/v_bid)::bigint','/(v_bid*1.001))::bigint');
 IF position('pg_try_advisory_xact_lock' in f)=0 OR position('pool.bot_count' in f)=0 THEN RAISE EXCEPTION 'tick_patch_failed'; END IF;
 EXECUTE f;
END $patch$;
CREATE OR REPLACE FUNCTION public.cancel_order(p_order uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF; PERFORM pg_advisory_xact_lock(73492001); PERFORM public._cancel_order(p_order,auth.uid()); END $$;