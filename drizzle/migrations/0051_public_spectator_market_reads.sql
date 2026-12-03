CREATE FUNCTION public.spectator_market_read(p_kind text, p_stock uuid DEFAULT NULL, p_bucket integer DEFAULT 360, p_count integer DEFAULT 39) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF p_kind = 'snapshot' THEN
  RETURN jsonb_build_object(
   'stocks',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'symbol',s.symbol,'market',s.market,'logo_url',s.logo_url,'last_price',s.last_price,'total_shares',s.total_shares,'delisted',s.delisted) ORDER BY s.created_at),'[]') FROM stocks s WHERE NOT s.delisted),
   'metrics',(SELECT coalesce(jsonb_agg(row_to_json(m)),'[]') FROM (SELECT s.id stock_id,coalesce(r.trading_value,0) trading_value,coalesce(r.volume,0) volume,CASE WHEN coalesce(b.price,f.price,s.last_price)>0 THEN (s.last_price/coalesce(b.price,f.price,s.last_price)-1)*100 ELSE 0 END change_pct FROM stocks s LEFT JOIN LATERAL(SELECT sum(price*qty) trading_value,sum(qty) volume FROM trades WHERE stock_id=s.id AND created_at>now()-interval '6 minutes' AND created_at<=now())r ON true LEFT JOIN LATERAL(SELECT price FROM trades WHERE stock_id=s.id AND created_at<=now()-interval '24 hours' ORDER BY created_at DESC,id DESC LIMIT 1)b ON true LEFT JOIN LATERAL(SELECT price FROM trades WHERE stock_id=s.id AND b.price IS NULL AND created_at>now()-interval '24 hours' AND created_at<=now() ORDER BY created_at,id LIMIT 1)f ON true WHERE NOT s.delisted)m),
   'news',(SELECT coalesce(jsonb_agg(row_to_json(n)),'[]') FROM (SELECT n.id,n.title,n.body,n.created_at,n.created_at+interval '5 days' expires_at,coalesce((SELECT jsonb_agg(jsonb_build_object('stock_id',s.id,'name',s.name,'symbol',s.symbol,'sentiment',i.sentiment,'reason',i.reason,'publication_price',i.publication_price,'current_price',s.last_price,'change_pct',(s.last_price/nullif(i.publication_price,0)-1)*100)) FROM news_stock_impacts i JOIN stocks s ON s.id=i.stock_id WHERE i.news_id=n.id AND NOT s.delisted),'[]') impacts FROM news n WHERE created_at>now()-interval '5 days' ORDER BY created_at DESC LIMIT 100)n),
   'indices',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'market_index_members',coalesce((SELECT jsonb_agg(jsonb_build_object('stock_id',m.stock_id)) FROM market_index_members m JOIN stocks s ON s.id=m.stock_id WHERE m.index_id=i.id AND NOT s.delisted),'[]')) ORDER BY i.created_at),'[]') FROM market_indices i),
   'treemaps',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'stock_ids',m.stock_ids) ORDER BY m.created_at),'[]') FROM market_treemaps m)
  );
 END IF;
 IF NOT EXISTS(SELECT 1 FROM stocks WHERE id=p_stock AND NOT delisted) THEN RETURN '[]'::jsonb; END IF;
 IF p_kind='candles' THEN
  IF p_bucket NOT IN (360,600,86400) OR p_count<1 OR p_count>39 THEN RAISE EXCEPTION 'Invalid chart range'; END IF;
  SELECT coalesce(jsonb_agg(row_to_json(c)),'[]') INTO result FROM public.candles(p_stock,p_bucket,p_count)c;
 ELSIF p_kind='book' THEN
  SELECT coalesce(jsonb_agg(row_to_json(b)),'[]') INTO result FROM public.order_book(p_stock)b;
 ELSIF p_kind='info' THEN
  SELECT jsonb_build_object('total_shares',s.total_shares,'volume_24h',coalesce((SELECT sum(t.price*t.qty) FROM trades t WHERE t.stock_id=s.id AND t.created_at>now()-interval '24 hours'),0)) INTO result FROM stocks s WHERE s.id=p_stock;
 ELSIF p_kind='reports' THEN
  SELECT coalesce(jsonb_agg(row_to_json(r)),'[]') INTO result FROM (SELECT quarter,assets FROM stock_asset_reports WHERE stock_id=p_stock ORDER BY quarter DESC LIMIT 9)r;
 ELSE RAISE EXCEPTION 'Invalid spectator read';
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.spectator_market_read(text,uuid,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.spectator_market_read(text,uuid,integer,integer) TO anon,authenticated,service_role;
COMMENT ON FUNCTION public.spectator_market_read(text,uuid,integer,integer) IS 'Bounded read-only spectator projection. No accounts, identities, raw orders/trades, holdings or mutation capabilities.';