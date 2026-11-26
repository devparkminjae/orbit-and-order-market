ALTER TABLE public.user_roles DROP CONSTRAINT user_roles_role_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_role_check CHECK (role IN ('admin', 'deputy'));

CREATE FUNCTION public.can_publish_world_news() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('admin','deputy'))
$$;
REVOKE ALL ON FUNCTION public.can_publish_world_news() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_publish_world_news() TO authenticated;

CREATE FUNCTION public.set_deputy_role(p_user uuid, p_enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
 IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_enabled IS NULL OR NOT EXISTS(SELECT 1 FROM public.accounts WHERE id=p_user AND NOT is_bot) THEN RAISE EXCEPTION 'invalid_account'; END IF;
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=p_user AND role='admin') THEN RAISE EXCEPTION 'administrator_role_protected'; END IF;
 IF p_enabled THEN
  INSERT INTO public.user_roles(user_id,role) VALUES(p_user,'deputy') ON CONFLICT DO NOTHING;
 ELSE
  DELETE FROM public.user_roles WHERE user_id=p_user AND role='deputy';
 END IF;
END
$$;
REVOKE ALL ON FUNCTION public.set_deputy_role(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_deputy_role(uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.publish_world_news(p_author uuid, p_title text, p_body text, p_impacts jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_item jsonb; v_price numeric; v_stock uuid;
BEGIN
 PERFORM m.k FROM public.sim_meta m WHERE m.k='bot_tick' FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=p_author AND role IN ('admin','deputy')) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF length(trim(p_title)) NOT BETWEEN 1 AND 200 OR length(trim(p_body)) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'invalid_news'; END IF;
 IF jsonb_typeof(p_impacts)<>'array' OR jsonb_array_length(p_impacts) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_impacts'; END IF;
 INSERT INTO public.news(title,body,stock_id) VALUES(trim(p_title),trim(p_body),NULL) RETURNING id INTO v_id;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_impacts) LOOP
  v_stock:=(v_item->>'stock_id')::uuid;
  SELECT s.last_price INTO v_price FROM public.stocks s WHERE s.id=v_stock AND NOT s.delisted FOR UPDATE;
  IF v_price IS NULL OR v_item->>'sentiment' NOT IN ('positive','negative','neutral') OR length(coalesce(v_item->>'reason',''))>500 THEN RAISE EXCEPTION 'invalid_stock_impact'; END IF;
  INSERT INTO public.news_stock_impacts(news_id,stock_id,sentiment,reason,publication_price) VALUES(v_id,v_stock,v_item->>'sentiment',coalesce(v_item->>'reason',''),v_price);
 END LOOP;
 RETURN v_id;
END
$$;
REVOKE ALL ON FUNCTION public.publish_world_news(uuid,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_world_news(uuid,text,text,jsonb) TO service_role;