CREATE OR REPLACE FUNCTION public.admin_issue_more_shares(p_stock uuid, p_shares bigint)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_price numeric; v_total bigint;
BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_shares IS NULL OR p_shares<1 OR p_shares>1000000000000 THEN RAISE EXCEPTION 'invalid_shares'; END IF;
SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=p_stock AND NOT s.delisted FOR UPDATE;
IF v_price IS NULL THEN RAISE EXCEPTION 'invalid_stock'; END IF;
UPDATE public.stocks s SET total_shares=s.total_shares+p_shares WHERE s.id=p_stock RETURNING s.total_shares INTO v_total;
INSERT INTO public.holdings(user_id,stock_id,qty,avg_cost) VALUES(auth.uid(),p_stock,p_shares,v_price)
ON CONFLICT (user_id,stock_id) DO UPDATE SET avg_cost=(holdings.qty*holdings.avg_cost+EXCLUDED.qty*EXCLUDED.avg_cost)/nullif(holdings.qty+EXCLUDED.qty,0), qty=holdings.qty+EXCLUDED.qty;
RETURN v_total;
END $function$;
REVOKE EXECUTE ON FUNCTION public.admin_issue_more_shares(uuid,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_issue_more_shares(uuid,bigint) TO authenticated;