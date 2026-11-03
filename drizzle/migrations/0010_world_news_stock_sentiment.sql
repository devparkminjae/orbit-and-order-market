CREATE TABLE public.news_stock_impacts (news_id uuid NOT NULL REFERENCES public.news(id) ON DELETE CASCADE,stock_id uuid NOT NULL REFERENCES public.stocks(id),sentiment text NOT NULL CHECK(sentiment IN ('positive','negative','neutral')),reason text NOT NULL DEFAULT '',publication_price numeric NOT NULL CHECK(publication_price>0),PRIMARY KEY(news_id,stock_id));
GRANT SELECT ON public.news_stock_impacts TO authenticated;
GRANT ALL ON public.news_stock_impacts TO service_role;
ALTER TABLE public.news_stock_impacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players read active news impacts" ON public.news_stock_impacts FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.news n WHERE n.id=news_id AND n.created_at>now()-interval '5 days'));
CREATE INDEX news_recent_idx ON public.news(created_at DESC);
CREATE INDEX news_impacts_stock_idx ON public.news_stock_impacts(stock_id,news_id);
CREATE FUNCTION public.publish_world_news(p_author uuid,p_title text,p_body text,p_impacts jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_item jsonb; v_price numeric; v_stock uuid;
BEGIN
 IF NOT public.is_admin(p_author) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF length(trim(p_title)) NOT BETWEEN 1 AND 200 OR length(trim(p_body)) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'invalid_news'; END IF;
 IF jsonb_typeof(p_impacts)<>'array' OR jsonb_array_length(p_impacts) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_impacts'; END IF;
 PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
 INSERT INTO public.news(title,body,stock_id) VALUES(trim(p_title),trim(p_body),NULL) RETURNING id INTO v_id;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_impacts) LOOP
  v_stock:=(v_item->>'stock_id')::uuid;
  SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=v_stock AND NOT s.delisted FOR UPDATE;
  IF v_price IS NULL OR v_item->>'sentiment' NOT IN ('positive','negative','neutral') OR length(coalesce(v_item->>'reason',''))>500 THEN RAISE EXCEPTION 'invalid_stock_impact'; END IF;
  INSERT INTO public.news_stock_impacts(news_id,stock_id,sentiment,reason,publication_price) VALUES(v_id,v_stock,v_item->>'sentiment',coalesce(v_item->>'reason',''),v_price);
 END LOOP;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.publish_world_news(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.publish_world_news(uuid,text,text,jsonb) TO service_role;
CREATE FUNCTION public.world_news_feed() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(row_to_json(feed) ORDER BY feed.created_at DESC),'[]'::jsonb) FROM (
 SELECT n.id,n.title,n.body,n.created_at,n.created_at+interval '5 days' expires_at,
 coalesce((SELECT jsonb_agg(jsonb_build_object('stock_id',s.id,'name',s.name,'symbol',s.symbol,'sentiment',i.sentiment,'reason',i.reason,'publication_price',i.publication_price,'current_price',s.last_price,'change_pct',(s.last_price/i.publication_price-1)*100) ORDER BY s.name) FROM public.news_stock_impacts i JOIN public.stocks s ON s.id=i.stock_id WHERE i.news_id=n.id),'[]'::jsonb) impacts
 FROM public.news n WHERE n.created_at>now()-interval '5 days' ORDER BY n.created_at DESC LIMIT 100
 ) feed);
END $$;
REVOKE ALL ON FUNCTION public.world_news_feed() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.world_news_feed() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.bot_tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_tick timestamptz; v_stock record; v_bot record; v_order record; v_signal text; v_price numeric; v_step numeric; v_bid numeric; v_ask numeric; v_px numeric; v_held bigint; v_cash numeric; v_random double precision;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
 UPDATE public.sim_meta m SET ts=now() WHERE m.k='bot_tick' AND m.ts<now()-interval '4 seconds' RETURNING m.ts INTO v_tick;
 IF v_tick IS NULL THEN RETURN; END IF;
 PERFORM public._clear_ai_orders(NULL,false,now()-interval '30 seconds');
 FOR v_stock IN SELECT s.id FROM public.stocks s WHERE NOT s.delisted LOOP
  SELECT i.sentiment INTO v_signal FROM public.news_stock_impacts i JOIN public.news n ON n.id=i.news_id WHERE i.stock_id=v_stock.id AND n.created_at>now()-interval '5 days' ORDER BY n.created_at DESC,n.id DESC LIMIT 1;
  IF v_signal IN ('positive','negative') THEN
   FOR v_order IN SELECT ord.id,ord.user_id FROM public.orders ord JOIN public.accounts acc ON acc.id=ord.user_id WHERE acc.is_bot AND acc.bot_active AND ord.stock_id=v_stock.id AND ord.status='open' AND ord.side=CASE WHEN v_signal='positive' THEN 'sell' ELSE 'buy' END ORDER BY ord.id LOOP
    PERFORM public._cancel_order(v_order.id,v_order.user_id);
   END LOOP;
  END IF;
  FOR v_bot IN SELECT acc.id FROM public.accounts acc WHERE acc.is_bot AND acc.bot_active ORDER BY random() LOOP
   SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=v_stock.id;
   v_step:=public.ai_quote_step(v_price);
   v_bid:=greatest(.0001,round((floor(v_price/v_step)-1)*v_step,4));
   v_ask:=round((ceil(v_price/v_step)+1)*v_step,4);
   v_random:=random();
   SELECT acc.cash INTO v_cash FROM public.accounts acc WHERE acc.id=v_bot.id;
   SELECT h.qty INTO v_held FROM public.holdings h WHERE h.user_id=v_bot.id AND h.stock_id=v_stock.id;
   v_held:=coalesce(v_held,0);
   v_px:=CASE WHEN v_signal='positive' OR v_random<.25 THEN v_ask ELSE v_bid END;
   IF coalesce(v_signal,'neutral')<>'negative' AND v_cash>=v_px*50 AND (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='buy' AND ord.status='open')<3 THEN
    PERFORM public._place_order(v_bot.id,v_stock.id,'buy','limit',v_px,50::bigint);
   END IF;
   v_px:=CASE WHEN v_signal='negative' OR (v_random>=.25 AND v_random<.5) THEN v_bid ELSE v_ask END;
   IF coalesce(v_signal,'neutral')<>'positive' AND v_held>=50 AND (SELECT count(*) FROM public.orders ord WHERE ord.user_id=v_bot.id AND ord.stock_id=v_stock.id AND ord.side='sell' AND ord.status='open')<3 THEN
    PERFORM public._place_order(v_bot.id,v_stock.id,'sell','limit',v_px,50::bigint);
   END IF;
  END LOOP;
 END LOOP;
END $$;