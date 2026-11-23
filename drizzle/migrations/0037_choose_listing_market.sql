DROP FUNCTION IF EXISTS public.list_company(numeric, bigint);
CREATE FUNCTION public.list_company(p_price numeric, p_shares bigint, p_market text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.companies; s uuid; country_value text; market_value text; BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'company_access_required'; END IF;
IF p_price IS NULL OR p_price<.1 OR p_price>1000000000 OR p_price::text IN ('NaN','Infinity','-Infinity') OR p_shares IS NULL OR p_shares<100000 OR p_shares>1000000000000 THEN RAISE EXCEPTION 'invalid_listing'; END IF;
IF p_market IS NOT NULL AND p_market NOT IN ('GLOBAL','USA','KOR','JPN') THEN RAISE EXCEPTION 'invalid_market'; END IF;
SELECT * INTO c FROM public.companies WHERE owner_id=auth.uid() FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'company_missing'; END IF; IF c.stock_id IS NOT NULL THEN RAISE EXCEPTION 'already_listed'; END IF;
IF p_market IS NOT NULL THEN market_value:=p_market; ELSE SELECT country INTO country_value FROM public.accounts WHERE id=auth.uid(); market_value:=CASE country_value WHEN 'US' THEN 'USA' WHEN 'KR' THEN 'KOR' WHEN 'JP' THEN 'JPN' ELSE coalesce(country_value,'GLOBAL') END; END IF;
INSERT INTO public.stocks(symbol,name,logo_url,market,last_price,total_shares,owner_id) VALUES('C'||upper(replace(c.id::text,'-','')),c.name,CASE WHEN c.logo_path IS NULL THEN NULL ELSE 'company-logo:'||c.logo_path END,market_value,p_price,p_shares,auth.uid()) RETURNING id INTO s;
INSERT INTO public.holdings(user_id,stock_id,qty,avg_cost) VALUES(auth.uid(),s,p_shares,p_price);
UPDATE public.companies SET stock_id=s WHERE id=c.id;
INSERT INTO public.news(stock_id,title,body) VALUES(s,c.name||' · Listed',p_shares||' shares · USD '||p_price||' per share'); RETURN s; END $$;
REVOKE ALL ON FUNCTION public.list_company(numeric,bigint,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_company(numeric,bigint,text) TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.admin_issue_stock(text, numeric, bigint, text);
CREATE FUNCTION public.admin_issue_stock(p_name text, p_price numeric, p_shares bigint, p_logo_path text DEFAULT NULL, p_market text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ DECLARE s uuid; BEGIN
IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'forbidden'; END IF;
IF p_name IS NULL OR char_length(trim(p_name)) NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'invalid_name'; END IF;
IF p_price IS NULL OR p_price<.1 OR p_price>1000000000 OR p_price::text IN ('NaN','Infinity','-Infinity') OR p_shares IS NULL OR p_shares<100000 OR p_shares>1000000000000 THEN RAISE EXCEPTION 'invalid_listing'; END IF;
IF p_market IS NOT NULL AND p_market NOT IN ('GLOBAL','USA','KOR','JPN') THEN RAISE EXCEPTION 'invalid_market'; END IF;
IF p_logo_path IS NOT NULL AND (split_part(p_logo_path,'/',1)<>auth.uid()::text OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='company-logos' AND name=p_logo_path)) THEN RAISE EXCEPTION 'invalid_logo'; END IF;
INSERT INTO public.stocks(symbol,name,logo_url,market,last_price,total_shares,owner_id) VALUES('S'||upper(replace(gen_random_uuid()::text,'-','')),trim(p_name),CASE WHEN p_logo_path IS NULL THEN NULL ELSE 'company-logo:'||p_logo_path END,coalesce(p_market,'GLOBAL'),p_price,p_shares,auth.uid()) RETURNING id INTO s;
INSERT INTO public.holdings(user_id,stock_id,qty,avg_cost) VALUES(auth.uid(),s,p_shares,p_price);
INSERT INTO public.news(stock_id,title,body) VALUES(s,trim(p_name)||' · Listed',p_shares||' shares · USD '||p_price||' per share');
RETURN s; END $$;
REVOKE ALL ON FUNCTION public.admin_issue_stock(text,numeric,bigint,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_issue_stock(text,numeric,bigint,text,text) TO authenticated, service_role;