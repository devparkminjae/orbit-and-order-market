REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.ai_stock_controls FROM authenticated,anon;
REVOKE SELECT ON public.ai_stock_controls FROM anon;
GRANT SELECT ON public.ai_stock_controls TO authenticated;
DO $migration$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.bot_tick()'::regprocedure) INTO definition;
 IF position('v_control_side text;' IN definition)=0 THEN RAISE EXCEPTION 'unexpected control implementation'; END IF;
 definition:=replace(definition,'v_control_side text;', 'v_control_side text; v_actual_price numeric;');
 definition:=replace(definition,'v_price:=public.ai_fair_price(v_price,v_fair);','v_actual_price:=v_price; v_price:=public.ai_fair_price(v_price,v_fair);');
 definition:=replace(definition,'v_control_side:=public.ai_control_side(v_price,v_control_reference,v_admin_direction);','v_control_side:=public.ai_control_side(v_actual_price,v_control_reference,v_admin_direction);');
 EXECUTE definition;
END $migration$;