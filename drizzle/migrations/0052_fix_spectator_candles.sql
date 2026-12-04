DO $do$
DECLARE def text;
BEGIN
 SELECT pg_get_functiondef('public.spectator_market_read(text,uuid,integer,integer)'::regprocedure) INTO def;
 IF position('jsonb_agg(row_to_json(c)),''[]'') INTO result FROM public.candles(p_stock,p_bucket,p_count)c' in def) = 0 THEN RAISE EXCEPTION 'candle branch not found'; END IF;
 def := replace(def, 'jsonb_agg(row_to_json(c)),''[]'') INTO result FROM public.candles(p_stock,p_bucket,p_count)c', 'jsonb_agg(to_jsonb(cx) ORDER BY cx.bucket),''[]'') INTO result FROM public.candles(p_stock,p_bucket,p_count) cx');
 def := replace(def, 'jsonb_agg(row_to_json(b)),''[]'') INTO result FROM public.order_book(p_stock)b', 'jsonb_agg(to_jsonb(bx)),''[]'') INTO result FROM public.order_book(p_stock) bx');
 EXECUTE def;
END $do$;