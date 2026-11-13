ALTER POLICY "Players read shared treemaps" ON public.market_treemaps USING (created_by = (SELECT auth.uid()));
CREATE OR REPLACE FUNCTION public.shared_market_treemaps()
RETURNS TABLE(id uuid, name text, stock_ids uuid[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
 RETURN QUERY SELECT m.id, m.name, m.stock_ids FROM public.market_treemaps m ORDER BY m.created_at, m.id;
END;
$$;
REVOKE ALL ON FUNCTION public.shared_market_treemaps() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shared_market_treemaps() TO authenticated, service_role;
ALTER POLICY "trader logo read" ON storage.objects USING (
 bucket_id = 'company-logos' AND auth.uid() IS NOT NULL AND (
 (storage.foldername(name))[1] = auth.uid()::text
 OR EXISTS (SELECT 1 FROM public.stocks s WHERE s.logo_url = 'company-logo:' || storage.objects.name)
 )
);
CREATE OR REPLACE FUNCTION public.stock_info(p_stock uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
 RETURN (
  SELECT jsonb_build_object(
   'volume_24h', coalesce((SELECT sum(t.price*t.qty) FROM public.trades t WHERE t.stock_id=p_stock AND t.created_at>now()-interval '24 hours'),0),
   'total_shares', s.total_shares,
   'ceo', (SELECT a.username FROM public.accounts a WHERE a.id=s.owner_id),
   'ceo_net_worth', CASE WHEN s.owner_id=auth.uid() THEN
    coalesce((SELECT a.cash FROM public.accounts a WHERE a.id=auth.uid()),0)
    + coalesce((SELECT sum(h.qty*st.last_price) FROM public.holdings h JOIN public.stocks st ON st.id=h.stock_id WHERE h.user_id=auth.uid()),0)
    + coalesce((SELECT sum(o.price*o.remaining) FROM public.orders o WHERE o.user_id=auth.uid() AND o.status='open' AND o.side='buy'),0)
    + coalesce((SELECT sum(o.remaining*st.last_price) FROM public.orders o JOIN public.stocks st ON st.id=o.stock_id WHERE o.user_id=auth.uid() AND o.status='open' AND o.side='sell'),0)
    ELSE NULL END,
   'prev_price', (SELECT t.price FROM public.trades t WHERE t.stock_id=p_stock AND t.created_at<=now()-interval '24 hours' ORDER BY t.created_at DESC LIMIT 1)
  ) FROM public.stocks s WHERE s.id=p_stock
 );
END;
$$;
REVOKE ALL ON FUNCTION public.stock_info(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.stock_info(uuid) TO authenticated, service_role;