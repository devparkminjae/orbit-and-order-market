CREATE OR REPLACE FUNCTION public.economic_market_metrics()
RETURNS TABLE(stock_id uuid, trading_value numeric, volume numeric, change_pct numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  RETURN QUERY
  SELECT s.id, coalesce(recent.trading_value, 0), coalesce(recent.volume, 0),
    CASE WHEN coalesce(baseline.price, first_trade.price, s.last_price) > 0
      THEN (s.last_price / coalesce(baseline.price, first_trade.price, s.last_price) - 1) * 100 ELSE 0 END
  FROM public.stocks s
  LEFT JOIN LATERAL (
    SELECT sum(t.price * t.qty) AS trading_value, sum(t.qty)::numeric AS volume
    FROM public.trades t WHERE t.stock_id = s.id AND t.created_at > now() - interval '6 minutes' AND t.created_at <= now()
  ) recent ON true
  LEFT JOIN LATERAL (
    SELECT t.price FROM public.trades t
    WHERE t.stock_id = s.id AND t.created_at <= now() - interval '24 hours'
    ORDER BY t.created_at DESC, t.id DESC LIMIT 1
  ) baseline ON true
  LEFT JOIN LATERAL (
    SELECT t.price FROM public.trades t
    WHERE t.stock_id = s.id AND baseline.price IS NULL AND t.created_at > now() - interval '24 hours' AND t.created_at <= now()
    ORDER BY t.created_at, t.id LIMIT 1
  ) first_trade ON true
  WHERE NOT s.delisted;
END;
$$;
REVOKE ALL ON FUNCTION public.economic_market_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.economic_market_metrics() TO authenticated;
COMMENT ON FUNCTION public.economic_market_metrics() IS 'Authenticated stock-only metrics: rolling six-minute turnover and share volume; rolling 24-hour price change, falling back to first trade for newly traded stocks. No account data or mutations.';