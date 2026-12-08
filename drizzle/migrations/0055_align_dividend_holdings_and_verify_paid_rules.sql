DO $align_dividends$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.distribute_daily_dividends()'::regprocedure);
 f:=replace(f,'s.id=v.stock_id AND NOT s.delisted','s.id=v.stock_id');
 EXECUTE f;
END $align_dividends$;
-- Transactional regression checks. Every fixture and credit rolls back inside
-- the subtransaction, including credits to existing users from the daily job.
DO $premium_tests$
DECLARE
  u uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); s uuid:=gen_random_uuid();
  pay uuid:=gen_random_uuid(); pay2 uuid:=gen_random_uuid(); pos uuid;
  before_cash numeric; after_cash numeric; deadline timestamptz; rejected boolean;
BEGIN
  BEGIN
    INSERT INTO public.accounts(id,username,cash,is_bot,is_admin,language,currency)
    VALUES(u,'premium-test-'||u::text,1000,false,false,'ko','USD'),
          (u2,'premium-test-'||u2::text,1000,false,false,'ko','USD');
    INSERT INTO public.stocks(id,symbol,name,market,last_price,total_shares,owner_id)
    VALUES(s,'TEST'||replace(s::text,'-',''),'Transactional test','GLOBAL',100,30,u);
    INSERT INTO public.holdings(user_id,stock_id,qty,avg_cost) VALUES(u,s,10,100),(u2,s,10,100);
    INSERT INTO public.orders(user_id,stock_id,side,price,qty,remaining,status)
    VALUES(u,s,'sell',110,5,5,'open'),(u2,s,'sell',110,5,5,'open');
    INSERT INTO public.payments(id,user_id,plan,amount_krw,state)
    VALUES(pay,u,'pro',3000,'creating'),(pay2,u2,'pro_plus',15000,'creating');

    -- Provider callback may arrive before the request has stored its number.
    PERFORM public.apply_payapp_feedback(pay,'test-pro','paid');
    PERFORM public.apply_payapp_feedback(pay2,'test-plus','paid');
    SELECT entitlement_ends_at INTO deadline FROM public.payments WHERE id=pay;
    PERFORM public.apply_payapp_feedback(pay,'test-pro','paid');
    ASSERT (SELECT entitlement_ends_at=deadline FROM public.payments WHERE id=pay), 'receipt replay extended entitlement';
    ASSERT (SELECT entitlement_ends_at-entitlement_starts_at=interval '30 days' FROM public.payments WHERE id=pay), 'pass must last 30 days';
    ASSERT public.has_active_plan(u,'pro') AND NOT public.has_active_plan(u,'pro_plus'), 'Pro entitlement mismatch';
    ASSERT public.has_active_plan(u2,'pro_plus'), 'Pro+ entitlement missing';

    -- No player session or client call is needed for the daily payout.
    PERFORM set_config('request.jwt.claim.sub','',true);
    PERFORM public.distribute_daily_dividends();
    ASSERT (SELECT amount=75 AND stock_value=1500 AND rate=.05 FROM public.daily_dividends WHERE user_id=u), 'Pro must pay 5% including sell reservations';
    ASSERT (SELECT amount=150 AND stock_value=1500 AND rate=.10 FROM public.daily_dividends WHERE user_id=u2), 'Pro+ must pay 10% offline';
    ASSERT (SELECT cash=1075 FROM public.accounts WHERE id=u), 'Pro dividend not credited';
    ASSERT (SELECT cash=1150 FROM public.accounts WHERE id=u2), 'Pro+ dividend not credited';
    PERFORM public.distribute_daily_dividends();
    ASSERT (SELECT cash=1075 FROM public.accounts WHERE id=u), 'duplicate daily Pro dividend';
    ASSERT (SELECT cash=1150 FROM public.accounts WHERE id=u2), 'duplicate daily Pro+ dividend';

    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    rejected:=false;
    BEGIN PERFORM public.open_leveraged_position(s,100,10);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM='paid_plan_required' THEN rejected:=true; ELSE RAISE; END IF;
    END;
    ASSERT rejected,'Pro must not open x10';
    pos:=public.open_leveraged_position(s,100,2);
    SELECT cash INTO before_cash FROM public.accounts WHERE id=u;
    ASSERT public.close_leveraged_position(pos)=100,'flat-price close must return margin';
    PERFORM public.close_leveraged_position(pos);
    SELECT cash INTO after_cash FROM public.accounts WHERE id=u;
    ASSERT after_cash=before_cash+100,'repeat close paid twice';

    PERFORM set_config('request.jwt.claim.sub',u2::text,true);
    pos:=public.open_leveraged_position(s,100,10);
    UPDATE public.stocks SET last_price=89 WHERE id=s;
    ASSERT (SELECT state='liquidated' AND payout=0 FROM public.leveraged_positions WHERE id=pos),'x10 must liquidate at zero';
    UPDATE public.stocks SET last_price=120 WHERE id=s;
    ASSERT (SELECT state='liquidated' AND payout=0 FROM public.leveraged_positions WHERE id=pos),'liquidation must not resurrect';
    SELECT cash INTO before_cash FROM public.accounts WHERE id=u2;
    ASSERT public.close_leveraged_position(pos)=0,'liquidated position returned funds';
    ASSERT (SELECT cash=before_cash FROM public.accounts WHERE id=u2),'liquidation changed available cash';
    ASSERT public._leveraged_value(100,-1,100,90)=110,'inverse must gain on a falling price';
    ASSERT public._leveraged_value(100,-1,100,200)=0,'inverse must liquidate at double the entry';
    pos:=public.open_leveraged_position(s,100,-1);
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    rejected:=false;
    BEGIN PERFORM public.close_leveraged_position(pos);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM='position_not_found' THEN rejected:=true; ELSE RAISE; END IF;
    END;
    ASSERT rejected,'another player closed a position';

    PERFORM public.apply_payapp_feedback(pay,'test-pro','cancelled');
    PERFORM public.apply_payapp_feedback(pay,'test-pro','paid');
    ASSERT NOT public.has_active_plan(u,'pro'),'cancelled receipt replay restored access';
    UPDATE public.payments SET entitlement_ends_at=now()-interval '1 second' WHERE id=pay2;
    ASSERT NOT public.has_active_plan(u2,'pro_plus'),'expired pass retains access';
    PERFORM set_config('request.jwt.claim.sub',u2::text,true);
    ASSERT public.close_leveraged_position(pos)=100,'expired player cannot close existing position';
    RAISE EXCEPTION USING ERRCODE='ZP001',MESSAGE='rollback successful premium fixtures';
  EXCEPTION WHEN SQLSTATE 'ZP001' THEN
    NULL;
  END;
END $premium_tests$;