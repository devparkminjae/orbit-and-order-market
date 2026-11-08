CREATE OR REPLACE FUNCTION public._place_order(p_user uuid, p_stock uuid, p_side text, p_type text, p_price numeric, p_qty bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cash numeric; v_hold bigint; v_rem bigint := p_qty; v_fill bigint; v_px numeric;
  o record; v_filled bigint := 0; v_spent numeric := 0; v_delisted boolean;
  v_filled_orders uuid[] := '{}';
BEGIN
  IF p_qty IS NULL OR p_qty <= 0 THEN RAISE EXCEPTION 'invalid quantity'; END IF;
  IF p_side NOT IN ('buy','sell') OR p_type NOT IN ('market','limit') THEN RAISE EXCEPTION 'invalid order'; END IF;
  IF p_type = 'limit' AND (p_price IS NULL OR p_price <= 0) THEN RAISE EXCEPTION 'invalid price'; END IF;
  SELECT delisted INTO v_delisted FROM stocks WHERE id = p_stock;
  IF v_delisted IS NULL OR v_delisted THEN RAISE EXCEPTION 'stock not tradable'; END IF;
  IF p_type = 'limit' THEN p_price := round(p_price, 4); END IF;
  SELECT cash INTO v_cash FROM accounts WHERE id = p_user FOR UPDATE;
  IF p_side = 'buy' THEN
    IF p_type = 'limit' THEN
      IF v_cash < p_price * p_qty THEN RAISE EXCEPTION 'insufficient cash'; END IF;
      UPDATE accounts SET cash = cash - p_price * p_qty WHERE id = p_user;
    END IF;
    FOR o IN SELECT * FROM orders WHERE stock_id = p_stock AND side = 'sell' AND status = 'open'
             AND user_id <> p_user AND (p_type = 'market' OR price <= p_price)
             ORDER BY price ASC, created_at ASC FOR UPDATE LOOP
      EXIT WHEN v_rem <= 0;
      v_px := o.price;
      v_fill := least(v_rem, o.remaining);
      IF p_type = 'market' THEN
        SELECT cash INTO v_cash FROM accounts WHERE id = p_user;
        v_fill := least(v_fill, floor(v_cash / v_px)::bigint);
        EXIT WHEN v_fill <= 0;
        UPDATE accounts SET cash = cash - v_px * v_fill WHERE id = p_user;
      ELSE
        UPDATE accounts SET cash = cash + (p_price - v_px) * v_fill WHERE id = p_user;
      END IF;
      UPDATE accounts SET cash = cash + v_px * v_fill WHERE id = o.user_id;
      UPDATE orders SET remaining = remaining - v_fill,
        status = CASE WHEN remaining - v_fill = 0 THEN 'filled' ELSE 'open' END WHERE id = o.id;
      INSERT INTO holdings(user_id, stock_id, qty, avg_cost) VALUES (p_user, p_stock, v_fill, v_px)
        ON CONFLICT (user_id, stock_id) DO UPDATE SET
          avg_cost = CASE WHEN holdings.qty + excluded.qty = 0 THEN 0
            ELSE (holdings.avg_cost * holdings.qty + excluded.avg_cost * excluded.qty) / (holdings.qty + excluded.qty) END,
          qty = holdings.qty + excluded.qty;
      INSERT INTO trades(stock_id, price, qty, buyer_id, seller_id) VALUES (p_stock, v_px, v_fill, p_user, o.user_id);
      IF o.remaining - v_fill = 0 THEN v_filled_orders := array_append(v_filled_orders, o.id); END IF;
      UPDATE stocks SET last_price = v_px WHERE id = p_stock;
      v_rem := v_rem - v_fill; v_filled := v_filled + v_fill; v_spent := v_spent + v_px * v_fill;
    END LOOP;
  ELSE
    SELECT qty INTO v_hold FROM holdings WHERE user_id = p_user AND stock_id = p_stock FOR UPDATE;
    IF coalesce(v_hold,0) < p_qty THEN RAISE EXCEPTION 'insufficient shares'; END IF;
    UPDATE holdings SET qty = qty - p_qty WHERE user_id = p_user AND stock_id = p_stock;
    FOR o IN SELECT * FROM orders WHERE stock_id = p_stock AND side = 'buy' AND status = 'open'
             AND user_id <> p_user AND (p_type = 'market' OR price >= p_price)
             ORDER BY price DESC, created_at ASC FOR UPDATE LOOP
      EXIT WHEN v_rem <= 0;
      v_px := o.price;
      v_fill := least(v_rem, o.remaining);
      UPDATE accounts SET cash = cash + v_px * v_fill WHERE id = p_user;
      UPDATE orders SET remaining = remaining - v_fill,
        status = CASE WHEN remaining - v_fill = 0 THEN 'filled' ELSE 'open' END WHERE id = o.id;
      INSERT INTO holdings(user_id, stock_id, qty, avg_cost) VALUES (o.user_id, p_stock, v_fill, v_px)
        ON CONFLICT (user_id, stock_id) DO UPDATE SET
          avg_cost = CASE WHEN holdings.qty + excluded.qty = 0 THEN 0
            ELSE (holdings.avg_cost * holdings.qty + excluded.avg_cost * excluded.qty) / (holdings.qty + excluded.qty) END,
          qty = holdings.qty + excluded.qty;
      INSERT INTO trades(stock_id, price, qty, buyer_id, seller_id) VALUES (p_stock, v_px, v_fill, o.user_id, p_user);
      IF o.remaining - v_fill = 0 THEN v_filled_orders := array_append(v_filled_orders, o.id); END IF;
      UPDATE stocks SET last_price = v_px WHERE id = p_stock;
      v_rem := v_rem - v_fill; v_filled := v_filled + v_fill; v_spent := v_spent + v_px * v_fill;
    END LOOP;
  END IF;
  DELETE FROM public.orders WHERE id = ANY(v_filled_orders) AND status = 'filled' AND remaining = 0;
  IF v_rem > 0 THEN
    IF p_type = 'limit' THEN
      INSERT INTO orders(user_id, stock_id, side, price, qty, remaining) VALUES (p_user, p_stock, p_side, p_price, p_qty, v_rem);
    ELSIF p_side = 'sell' THEN
      UPDATE holdings SET qty = qty + v_rem WHERE user_id = p_user AND stock_id = p_stock;
    END IF;
  END IF;
  RETURN jsonb_build_object('filled', v_filled, 'value', v_spent, 'resting', CASE WHEN p_type='limit' THEN v_rem ELSE 0 END);
END $$;
REVOKE ALL ON FUNCTION public._place_order(uuid,uuid,text,text,numeric,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._place_order(uuid,uuid,text,text,numeric,bigint) TO service_role;