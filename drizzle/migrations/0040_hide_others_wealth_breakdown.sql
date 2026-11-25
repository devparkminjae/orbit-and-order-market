CREATE OR REPLACE FUNCTION public.player_wealth_leaderboard()
 RETURNS TABLE(rank bigint, username text, cash numeric, reserved_cash numeric, stock_value numeric, total_wealth numeric, is_self boolean)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  RETURN QUERY SELECT l.rank,l.username,
    CASE WHEN l.is_self THEN l.cash END, CASE WHEN l.is_self THEN l.reserved_cash END, CASE WHEN l.is_self THEN l.stock_value END,
    l.total_wealth,l.is_self
  FROM public.player_wealth_leaderboard_with_country() l;
END $$;
CREATE OR REPLACE FUNCTION public.player_wealth_leaderboard_with_country()
 RETURNS TABLE(rank bigint, username text, cash numeric, reserved_cash numeric, stock_value numeric, total_wealth numeric, is_self boolean, country text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  RETURN QUERY
  WITH buy_reserves AS (
    SELECT o.user_id, sum(o.price * o.remaining) AS value FROM public.orders o WHERE o.status = 'open' AND o.side = 'buy' GROUP BY o.user_id
  ), share_values AS (
    SELECT v.user_id, sum(v.qty * s.last_price) AS value
    FROM (SELECT h.user_id, h.stock_id, h.qty FROM public.holdings h
      UNION ALL SELECT o.user_id, o.stock_id, o.remaining FROM public.orders o WHERE o.status = 'open' AND o.side = 'sell') v
    JOIN public.stocks s ON s.id = v.stock_id GROUP BY v.user_id
  ), wealth AS (
    SELECT a.id, a.username, a.country, a.cash, coalesce(b.value, 0) AS reserved_cash, coalesce(v.value, 0) AS stock_value,
      a.cash + coalesce(b.value, 0) + coalesce(v.value, 0) AS total_wealth
    FROM public.accounts a LEFT JOIN buy_reserves b ON b.user_id = a.id LEFT JOIN share_values v ON v.user_id = a.id WHERE NOT a.is_bot
  )
  SELECT dense_rank() OVER (ORDER BY w.total_wealth DESC), w.username,
    CASE WHEN w.id = auth.uid() THEN w.cash END, CASE WHEN w.id = auth.uid() THEN w.reserved_cash END, CASE WHEN w.id = auth.uid() THEN w.stock_value END,
    round(w.total_wealth, -1), w.id = auth.uid(), w.country
  FROM wealth w ORDER BY w.total_wealth DESC, w.username, w.id;
END $$;
REVOKE ALL ON FUNCTION public.player_wealth_leaderboard() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.player_wealth_leaderboard_with_country() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.player_wealth_leaderboard() TO authenticated;
GRANT EXECUTE ON FUNCTION public.player_wealth_leaderboard_with_country() TO authenticated;