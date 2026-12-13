-- Item cost snapshots are vendor-only (customers can read their own order_items).
create table public.order_item_costs (
  order_item_id uuid primary key references public.order_items(id) on delete cascade,
  unit_cost_kobo integer not null default 0 check (unit_cost_kobo between 0 and 1000000000)
);
alter table public.order_item_costs enable row level security;
create policy "order item costs vendor read" on public.order_item_costs for select to authenticated using (
  exists (select 1 from public.order_items oi
          join public.orders o on o.id = oi.order_id
          join public.vendors v on v.id = o.vendor_id
          where oi.id = order_item_id and v.owner_id = (select auth.uid())));
revoke all on public.order_item_costs from anon;

alter table public.order_items drop column unit_cost_kobo;
alter table public.order_items add constraint order_items_qty_max check (qty <= 1000);
alter table public.orders add constraint orders_total_max check (total_kobo <= 1000000000);

-- Orders are created only through create_order (below), never by direct client inserts.
drop policy "orders customer insert" on public.orders;
drop policy "order items customer insert" on public.order_items;

-- Creates a pending order for one store in a single transaction:
-- prices come from products (never the client), stock is checked under a row lock,
-- and stock held by recent pending orders (30 min) counts as reserved, so two
-- customers cannot both order the last item. Errors are raised as short codes.
create function public.create_order(p_vendor_id uuid, p_items jsonb)
returns table (order_id uuid, reference text, total_kobo integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_order_id uuid := gen_random_uuid();
  v_ref text := 'cf_' || replace(v_order_id::text, '-', '');
  v_owner uuid;
  v_count int;
  v_total bigint;
  r record;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'invalid_items';
  end if;

  select v.owner_id into v_owner from public.vendors v where v.id = p_vendor_id;
  if v_owner is null then raise exception 'store_not_found'; end if;
  if v_owner = v_uid then raise exception 'own_store'; end if;

  create temp table _cart on commit drop as
    select (e->>'product_id')::uuid as product_id, (e->>'qty')::int as qty
    from jsonb_array_elements(p_items) e;
  if exists (select 1 from pg_temp._cart where qty is null or qty not between 1 and 1000)
     or (select count(distinct product_id) from pg_temp._cart) <> (select count(*) from pg_temp._cart) then
    raise exception 'invalid_items';
  end if;

  -- Lock the store's ordered products so concurrent checkouts queue up here.
  perform 1 from public.products p
    where p.id in (select c.product_id from pg_temp._cart c) and p.vendor_id = p_vendor_id and p.active
    for update;
  select count(*) into v_count from public.products p join pg_temp._cart c on c.product_id = p.id
    where p.vendor_id = p_vendor_id and p.active;
  if v_count <> (select count(*) from pg_temp._cart) then raise exception 'invalid_items'; end if;

  for r in
    select c.product_id, c.qty,
      coalesce((select sum(m.qty_change) from public.inventory_movements m where m.product_id = c.product_id), 0)
      - coalesce((select sum(oi.qty) from public.order_items oi join public.orders o on o.id = oi.order_id
                  where oi.product_id = c.product_id and o.status = 'pending'
                    and o.created_at > now() - interval '30 minutes'), 0) as available
    from pg_temp._cart c
  loop
    if r.available < r.qty then raise exception 'insufficient_stock'; end if;
  end loop;

  select sum(p.price_kobo::bigint * c.qty) into v_total
    from public.products p join pg_temp._cart c on c.product_id = p.id;
  if v_total > 1000000000 then raise exception 'total_too_large'; end if;

  insert into public.orders (id, customer_id, vendor_id, status, total_kobo, paystack_reference)
    values (v_order_id, v_uid, p_vendor_id, 'pending', v_total::int, v_ref);

  with items as (
    insert into public.order_items (order_id, product_id, qty, unit_price_kobo)
    select v_order_id, p.id, c.qty, p.price_kobo
    from public.products p join pg_temp._cart c on c.product_id = p.id
    returning id, product_id
  )
  insert into public.order_item_costs (order_item_id, unit_cost_kobo)
    select i.id, coalesce(pc.cost_price_kobo, 0)
    from items i left join public.product_costs pc on pc.product_id = i.product_id;

  return query select v_order_id, v_ref, v_total::int;
end;
$$;
revoke all on function public.create_order(uuid, jsonb) from public, anon;
grant execute on function public.create_order(uuid, jsonb) to authenticated;
