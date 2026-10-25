
-- ACCOUNTS (humans + AI bots)
create table public.accounts (
  id uuid primary key,
  username text not null unique,
  cash numeric(20,4) not null default 5000,
  is_bot boolean not null default false,
  is_admin boolean not null default false,
  language text,
  currency text not null default 'USD',
  country text,
  created_at timestamptz not null default now()
);
grant select on public.accounts to authenticated;
grant all on public.accounts to service_role;
alter table public.accounts enable row level security;
create policy "read own account" on public.accounts for select to authenticated using (id = auth.uid());

create or replace function public.is_admin(_uid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select is_admin from public.accounts where id = _uid), false) $$;

-- STOCKS
create table public.stocks (
  id uuid primary key default gen_random_uuid(),
  symbol text not null unique,
  name text not null,
  logo_url text,
  market text not null default 'GLOBAL',
  last_price numeric(20,4) not null,
  total_shares bigint not null,
  owner_id uuid,
  delisted boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.stocks to authenticated;
grant all on public.stocks to service_role;
alter table public.stocks enable row level security;
create policy "read stocks" on public.stocks for select to authenticated using (true);

-- HOLDINGS
create table public.holdings (
  user_id uuid not null,
  stock_id uuid not null references public.stocks(id) on delete cascade,
  qty bigint not null default 0,
  avg_cost numeric(20,4) not null default 0,
  primary key (user_id, stock_id)
);
grant select on public.holdings to authenticated;
grant all on public.holdings to service_role;
alter table public.holdings enable row level security;
create policy "read own holdings" on public.holdings for select to authenticated using (user_id = auth.uid());

-- ORDERS
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  stock_id uuid not null references public.stocks(id) on delete cascade,
  side text not null check (side in ('buy','sell')),
  price numeric(20,4) not null,
  qty bigint not null,
  remaining bigint not null,
  status text not null default 'open' check (status in ('open','filled','cancelled')),
  created_at timestamptz not null default now()
);
create index orders_book_idx on public.orders (stock_id, side, status, price);
grant select on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "read own orders" on public.orders for select to authenticated using (user_id = auth.uid());

-- TRADES
create table public.trades (
  id bigserial primary key,
  stock_id uuid not null references public.stocks(id) on delete cascade,
  price numeric(20,4) not null,
  qty bigint not null,
  buyer_id uuid not null,
  seller_id uuid not null,
  created_at timestamptz not null default now()
);
create index trades_stock_time_idx on public.trades (stock_id, created_at desc);
grant all on public.trades to service_role;
alter table public.trades enable row level security;

-- NEWS
create table public.news (
  id uuid primary key default gen_random_uuid(),
  stock_id uuid references public.stocks(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 4000),
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.news to authenticated;
grant all on public.news to service_role;
alter table public.news enable row level security;
create policy "read news" on public.news for select to authenticated using (true);
create policy "admin insert news" on public.news for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "admin update news" on public.news for update to authenticated using (public.is_admin(auth.uid()));
create policy "admin delete news" on public.news for delete to authenticated using (public.is_admin(auth.uid()));

-- META (bot tick throttle)
create table public.sim_meta (k text primary key, ts timestamptz not null default now());
grant all on public.sim_meta to service_role;
alter table public.sim_meta enable row level security;
insert into public.sim_meta(k, ts) values ('bot_tick', now() - interval '1 hour');

-- SEED: SISC + 3 AI traders
insert into public.stocks (symbol, name, market, last_price, total_shares)
values ('SISC', 'SISC', 'GLOBAL', 1, 100000);
insert into public.accounts (id, username, cash, is_bot) values
 ('00000000-0000-0000-0000-00000000a001', 'AI Alpha', 50000, true),
 ('00000000-0000-0000-0000-00000000a002', 'AI Beta', 50000, true),
 ('00000000-0000-0000-0000-00000000a003', 'AI Gamma', 50000, true);

-- SIGNUP TRIGGER
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare uname text := coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1));
        sisc uuid;
begin
  insert into public.accounts (id, username, is_admin) values (new.id, uname, uname = '관리자');
  if uname = '관리자' then
    select id into sisc from public.stocks where symbol = 'SISC';
    update public.stocks set owner_id = new.id where id = sisc and owner_id is null;
    insert into public.holdings (user_id, stock_id, qty, avg_cost) values (new.id, sisc, 100000, 1)
      on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- MATCHING ENGINE
create or replace function public._place_order(p_user uuid, p_stock uuid, p_side text, p_type text, p_price numeric, p_qty bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_cash numeric; v_hold bigint; v_rem bigint := p_qty; v_fill bigint; v_px numeric;
  o record; v_filled bigint := 0; v_spent numeric := 0; v_delisted boolean;
begin
  if p_qty is null or p_qty <= 0 then raise exception 'invalid quantity'; end if;
  if p_side not in ('buy','sell') or p_type not in ('market','limit') then raise exception 'invalid order'; end if;
  if p_type = 'limit' and (p_price is null or p_price <= 0) then raise exception 'invalid price'; end if;
  select delisted into v_delisted from stocks where id = p_stock;
  if v_delisted is null or v_delisted then raise exception 'stock not tradable'; end if;
  if p_type = 'limit' then p_price := round(p_price, 4); end if;

  select cash into v_cash from accounts where id = p_user for update;

  if p_side = 'buy' then
    if p_type = 'limit' then
      if v_cash < p_price * p_qty then raise exception 'insufficient cash'; end if;
      update accounts set cash = cash - p_price * p_qty where id = p_user;
    end if;
    for o in select * from orders where stock_id = p_stock and side = 'sell' and status = 'open'
             and user_id <> p_user and (p_type = 'market' or price <= p_price)
             order by price asc, created_at asc for update loop
      exit when v_rem <= 0;
      v_px := o.price;
      v_fill := least(v_rem, o.remaining);
      if p_type = 'market' then
        select cash into v_cash from accounts where id = p_user;
        v_fill := least(v_fill, floor(v_cash / v_px)::bigint);
        exit when v_fill <= 0;
        update accounts set cash = cash - v_px * v_fill where id = p_user;
      else
        update accounts set cash = cash + (p_price - v_px) * v_fill where id = p_user;
      end if;
      update accounts set cash = cash + v_px * v_fill where id = o.user_id;
      update orders set remaining = remaining - v_fill,
        status = case when remaining - v_fill = 0 then 'filled' else 'open' end where id = o.id;
      insert into holdings(user_id, stock_id, qty, avg_cost) values (p_user, p_stock, v_fill, v_px)
        on conflict (user_id, stock_id) do update set
          avg_cost = case when holdings.qty + excluded.qty = 0 then 0
            else (holdings.avg_cost * holdings.qty + excluded.avg_cost * excluded.qty) / (holdings.qty + excluded.qty) end,
          qty = holdings.qty + excluded.qty;
      insert into trades(stock_id, price, qty, buyer_id, seller_id) values (p_stock, v_px, v_fill, p_user, o.user_id);
      update stocks set last_price = v_px where id = p_stock;
      v_rem := v_rem - v_fill; v_filled := v_filled + v_fill; v_spent := v_spent + v_px * v_fill;
    end loop;
  else
    select qty into v_hold from holdings where user_id = p_user and stock_id = p_stock for update;
    if coalesce(v_hold,0) < p_qty then raise exception 'insufficient shares'; end if;
    update holdings set qty = qty - p_qty where user_id = p_user and stock_id = p_stock;
    for o in select * from orders where stock_id = p_stock and side = 'buy' and status = 'open'
             and user_id <> p_user and (p_type = 'market' or price >= p_price)
             order by price desc, created_at asc for update loop
      exit when v_rem <= 0;
      v_px := o.price;
      v_fill := least(v_rem, o.remaining);
      update accounts set cash = cash + v_px * v_fill where id = p_user;
      update orders set remaining = remaining - v_fill,
        status = case when remaining - v_fill = 0 then 'filled' else 'open' end where id = o.id;
      insert into holdings(user_id, stock_id, qty, avg_cost) values (o.user_id, p_stock, v_fill, v_px)
        on conflict (user_id, stock_id) do update set
          avg_cost = case when holdings.qty + excluded.qty = 0 then 0
            else (holdings.avg_cost * holdings.qty + excluded.avg_cost * excluded.qty) / (holdings.qty + excluded.qty) end,
          qty = holdings.qty + excluded.qty;
      insert into trades(stock_id, price, qty, buyer_id, seller_id) values (p_stock, v_px, v_fill, o.user_id, p_user);
      update stocks set last_price = v_px where id = p_stock;
      v_rem := v_rem - v_fill; v_filled := v_filled + v_fill; v_spent := v_spent + v_px * v_fill;
    end loop;
  end if;

  if v_rem > 0 then
    if p_type = 'limit' then
      insert into orders(user_id, stock_id, side, price, qty, remaining) values (p_user, p_stock, p_side, p_price, p_qty, v_rem);
    elsif p_side = 'sell' then
      update holdings set qty = qty + v_rem where user_id = p_user and stock_id = p_stock;
    end if;
  end if;
  return jsonb_build_object('filled', v_filled, 'value', v_spent, 'resting', case when p_type='limit' then v_rem else 0 end);
end $$;
revoke all on function public._place_order(uuid,uuid,text,text,numeric,bigint) from public, anon, authenticated;

create or replace function public.place_order(p_stock uuid, p_side text, p_type text, p_price numeric, p_qty bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return public._place_order(auth.uid(), p_stock, p_side, p_type, p_price, p_qty);
end $$;
grant execute on function public.place_order(uuid,text,text,numeric,bigint) to authenticated;

create or replace function public._cancel_order(p_order uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order and user_id = p_user and status = 'open' for update;
  if not found then return; end if;
  if o.side = 'buy' then
    update accounts set cash = cash + o.price * o.remaining where id = p_user;
  else
    update holdings set qty = qty + o.remaining where user_id = p_user and stock_id = o.stock_id;
  end if;
  update orders set status = 'cancelled' where id = p_order;
end $$;
revoke all on function public._cancel_order(uuid,uuid) from public, anon, authenticated;

create or replace function public.cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform public._cancel_order(p_order, auth.uid()); end $$;
grant execute on function public.cancel_order(uuid) to authenticated;

-- ORDER BOOK (aggregated, anonymous)
create or replace function public.order_book(p_stock uuid)
returns table(side text, price numeric, qty bigint)
language sql stable security definer set search_path = public as $$
  (select side, price, sum(remaining)::bigint from orders where stock_id = p_stock and status='open' and side='sell'
   group by side, price order by price asc limit 10)
  union all
  (select side, price, sum(remaining)::bigint from orders where stock_id = p_stock and status='open' and side='buy'
   group by side, price order by price desc limit 10)
$$;
grant execute on function public.order_book(uuid) to authenticated;

-- CANDLES
create or replace function public.candles(p_stock uuid, p_bucket int, p_count int)
returns table(bucket bigint, o numeric, h numeric, l numeric, c numeric, v bigint)
language sql stable security definer set search_path = public as $$
  select (floor(extract(epoch from created_at) / p_bucket) * p_bucket)::bigint as bucket,
    (array_agg(price order by created_at asc, id asc))[1],
    max(price), min(price),
    (array_agg(price order by created_at desc, id desc))[1],
    sum(qty)::bigint
  from trades
  where stock_id = p_stock and created_at > now() - make_interval(secs => p_bucket * p_count)
  group by 1 order by 1
$$;
grant execute on function public.candles(uuid,int,int) to authenticated;

-- STOCK INFO
create or replace function public.stock_info(p_stock uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'volume_24h', coalesce((select sum(price*qty) from trades where stock_id = p_stock and created_at > now() - interval '24 hours'),0),
    'total_shares', s.total_shares,
    'ceo', (select username from accounts where id = s.owner_id),
    'ceo_net_worth', coalesce((select a.cash from accounts a where a.id = s.owner_id),0)
       + coalesce((select sum(h.qty * st.last_price) from holdings h join stocks st on st.id = h.stock_id where h.user_id = s.owner_id),0)
       + coalesce((select sum(o.price*o.remaining) from orders o where o.user_id = s.owner_id and o.status='open' and o.side='buy'),0)
       + coalesce((select sum(o.remaining*st.last_price) from orders o join stocks st on st.id=o.stock_id where o.user_id = s.owner_id and o.status='open' and o.side='sell'),0),
    'prev_price', (select price from trades where stock_id = p_stock and created_at <= now() - interval '24 hours' order by created_at desc limit 1)
  ) from stocks s where s.id = p_stock
$$;
grant execute on function public.stock_info(uuid) to authenticated;

-- PREFS
create or replace function public.set_prefs(p_language text, p_currency text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_language is not null and p_language not in ('en','ko','ja','zh','fr','ru','nl','el') then raise exception 'bad language'; end if;
  if p_currency is not null and p_currency not in ('USD','KRW','JPY','EUR') then raise exception 'bad currency'; end if;
  update accounts set language = coalesce(p_language, language), currency = coalesce(p_currency, currency) where id = auth.uid();
end $$;
grant execute on function public.set_prefs(text,text) to authenticated;

-- ADMIN: delist
create or replace function public.admin_set_delisted(p_stock uuid, p_delisted boolean) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not public.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update stocks set delisted = p_delisted where id = p_stock;
  if p_delisted then
    for o in select id, user_id from orders where stock_id = p_stock and status = 'open' loop
      perform public._cancel_order(o.id, o.user_id);
    end loop;
  end if;
end $$;
grant execute on function public.admin_set_delisted(uuid,boolean) to authenticated;

-- AI TRADERS (throttled; any signed-in client can nudge it)
create or replace function public.bot_tick() returns void
language plpgsql security definer set search_path = public as $$
declare s record; b record; v_last timestamptz; px numeric; q bigint; r float; held bigint; o record; cash numeric;
begin
  update sim_meta set ts = now() where k = 'bot_tick' and ts < now() - interval '4 seconds' returning ts into v_last;
  if v_last is null then return; end if;

  for o in select id, user_id from orders where status='open' and created_at < now() - interval '3 minutes'
           and user_id in (select id from accounts where is_bot) loop
    perform public._cancel_order(o.id, o.user_id);
  end loop;

  for s in select id, last_price from stocks where not delisted loop
    for b in select id, username from accounts where is_bot loop
      r := random();
      select coalesce(qty,0) into held from holdings where user_id = b.id and stock_id = s.id;
      held := coalesce(held, 0);
      select a.cash into cash from accounts a where a.id = b.id;
      begin
        if b.username = 'AI Alpha' then
          -- momentum: leans buy, chases
          if r < 0.55 then
            px := s.last_price * (1 + (random()*0.03 - 0.01));
            q := greatest(1, floor((cash * 0.02) / px))::bigint;
            if cash > px * q then perform _place_order(b.id, s.id, 'buy', 'limit', px, q); end if;
          elsif held > 0 then
            px := s.last_price * (1 + (random()*0.03 - 0.005));
            perform _place_order(b.id, s.id, 'sell', 'limit', px, greatest(1, held / 4));
          end if;
        elsif b.username = 'AI Beta' then
          -- market maker: quotes both sides around last
          px := s.last_price * (1 - random()*0.015);
          q := greatest(1, floor((cash * 0.01) / px))::bigint;
          if cash > px * q then perform _place_order(b.id, s.id, 'buy', 'limit', px, q); end if;
          if held > 0 then
            perform _place_order(b.id, s.id, 'sell', 'limit', s.last_price * (1 + random()*0.015), greatest(1, held / 5));
          end if;
        else
          -- gamma: random, sometimes market orders
          if r < 0.25 and held > 0 then
            perform _place_order(b.id, s.id, 'sell', 'market', null, greatest(1, held / 6));
          elsif r < 0.5 then
            q := greatest(1, floor((cash * 0.01) / s.last_price))::bigint;
            perform _place_order(b.id, s.id, 'buy', 'market', null, q);
          elsif r < 0.75 then
            px := s.last_price * (1 + (random()*0.04 - 0.02));
            q := greatest(1, floor((cash * 0.015) / px))::bigint;
            if cash > px * q then perform _place_order(b.id, s.id, 'buy', 'limit', px, q); end if;
          elsif held > 0 then
            perform _place_order(b.id, s.id, 'sell', 'limit', s.last_price * (1 + (random()*0.04 - 0.01)), greatest(1, held / 4));
          end if;
        end if;
      exception when others then null;
      end;
    end loop;
  end loop;
end $$;
grant execute on function public.bot_tick() to authenticated;
