CREATE OR REPLACE FUNCTION public.player_wealth_leaderboard_with_country()
RETURNS TABLE (rank bigint, username text, cash numeric, reserved_cash numeric, stock_value numeric, total_wealth numeric, is_self boolean, country text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  RETURN QUERY
  WITH buy_reserves AS (
    SELECT o.user_id, sum(o.price * o.remaining) AS value FROM public.orders o WHERE o.status = 'open' AND o.side = 'buy' GROUP BY o.user_id
  ), share_values AS (
    SELECT v.user_id, sum(v.qty * s.last_price) AS value
    FROM (
      SELECT h.user_id, h.stock_id, h.qty FROM public.holdings h
      UNION ALL
      SELECT o.user_id, o.stock_id, o.remaining FROM public.orders o WHERE o.status = 'open' AND o.side = 'sell'
    ) v JOIN public.stocks s ON s.id = v.stock_id GROUP BY v.user_id
  ), wealth AS (
    SELECT a.id, a.username, a.country, a.cash, coalesce(b.value, 0) AS reserved_cash, coalesce(v.value, 0) AS stock_value,
      a.cash + coalesce(b.value, 0) + coalesce(v.value, 0) AS total_wealth
    FROM public.accounts a LEFT JOIN buy_reserves b ON b.user_id = a.id LEFT JOIN share_values v ON v.user_id = a.id WHERE NOT a.is_bot
  )
  SELECT dense_rank() OVER (ORDER BY w.total_wealth DESC), w.username, w.cash, w.reserved_cash, w.stock_value, w.total_wealth, w.id = auth.uid(), w.country
  FROM wealth w ORDER BY w.total_wealth DESC, w.username, w.id;
END;
$$;
REVOKE ALL ON FUNCTION public.player_wealth_leaderboard_with_country() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.player_wealth_leaderboard_with_country() TO authenticated;
COMMENT ON FUNCTION public.player_wealth_leaderboard_with_country() IS 'Authenticated nickname wealth rankings with server-detected country only; no account IDs exposed. Includes cash and reserved cash/shares, excludes bots.';
COMMENT ON FUNCTION public.player_wealth_leaderboard() IS 'Legacy wealth leaderboard retained for deployed clients; newer clients use player_wealth_leaderboard_with_country().';