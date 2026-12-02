CREATE OR REPLACE FUNCTION public.admin_delete_company(p_company uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
declare c record; o record;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  select id, logo_path, stock_id into c from companies where id = p_company for update;
  if not found then raise exception 'company_not_found'; end if;
  if c.stock_id is not null then
    update stocks set delisted = true where id = c.stock_id;
    for o in select id, user_id from orders where stock_id = c.stock_id and status = 'open' loop
      perform public._cancel_order(o.id, o.user_id);
    end loop;
  end if;
  delete from company_inventory where company_id = c.id;
  delete from company_sales where company_id = c.id;
  delete from companies where id = c.id;
  return jsonb_build_object('logo_path', c.logo_path, 'stock_id', c.stock_id);
end $$;

REVOKE ALL ON FUNCTION public.admin_delete_company(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_company(uuid) TO authenticated, service_role;