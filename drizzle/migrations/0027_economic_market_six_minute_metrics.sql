CREATE OR REPLACE FUNCTION public.economic_market_metrics()
RETURNS TABLE(stock_id uuid, trading_value numeric, volume numeric, change_pct numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  RETURN QUERY
  SELECT s.id, coalesce(recent.trading_value, 0), coalesce(recent.volume, 0),
    CASE WHEN coalesce(baseline.price, recent.first_price, s.last_price) > 0
      THEN (s.last_price / coalesce(baseline.price, recent.first_price, s.last_price) - 1) * 100 ELSE 0 END
  FROM public.stocks s
  LEFT JOIN LATERAL (
    SELECT sum(t.price * t.qty) AS trading_value, sum(t.qty)::numeric AS volume,
      (array_agg(t.price ORDER BY t.created_at, t.id))[1] AS first_price
    FROM public.trades t WHERE t.stock_id = s.id AND t.created_at > now() - interval '6 minutes' AND t.created_at <= now()
  ) recent ON true
  LEFT JOIN LATERAL (
    SELECT t.price FROM public.trades t
    WHERE t.stock_id = s.id AND t.created_at <= now() - interval '6 minutes'
    ORDER BY t.created_at DESC LIMIT 1
  ) baseline ON true
  WHERE NOT s.delisted;
END;
$$;
REVOKE ALL ON FUNCTION public.economic_market_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.economic_market_metrics() TO authenticated;
COMMENT ON FUNCTION public.economic_market_metrics() IS 'Authenticated public stock metrics only: rolling six-minute traded money, shares and price change. No trader identities or trading mutations.';