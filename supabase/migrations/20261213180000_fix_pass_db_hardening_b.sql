-- Fix pass F2b (verifier LOWs on F2):
-- 1. Adjustment-stock trigger only checks rows the caller owns; others fall through to RLS,
--    so the error can't reveal another vendor's stock and no foreign row gets locked.
-- 2. The 24h order cap gets its own error code (too_many_orders) and message.
-- 3. Tables created later by this role don't hand TRUNCATE/TRIGGER/REFERENCES to clients.

create or replace function public.check_adjustment_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock bigint;
begin
  if new.reason = 'adjustment' and new.qty_change < 0
     and exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
                 where p.id = new.product_id and v.owner_id = auth.uid()) then
    perform 1 from public.products p where p.id = new.product_id for update; -- serialise per product
    select coalesce(sum(m.qty_change), 0) into v_stock
      from public.inventory_movements m where m.product_id = new.product_id;
    if v_stock + new.qty_change < 0 then
      raise exception 'negative_stock' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.check_adjustment_stock() from public, anon, authenticated;

create or replace function public.create_order(p_vendor_id uuid, p_items jsonb)
 returns table(order_id uuid, reference text, total_kobo integer)
 language plpgsql
 security definer
 set search_path to ''
as $function$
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

  perform pg_advisory_xact_lock(hashtextextended('create_order:' || v_uid::text, 0));

  if (select count(*) from public.orders o
      where o.customer_id = v_uid and o.status = 'pending'
        and o.created_at > now() - interval '15 minutes') >= 3 then
    raise exception 'too_many_pending';
  end if;
  if (select count(*) from public.orders o
      where o.customer_id = v_uid and o.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'too_many_orders';
  end if;

  drop table if exists pg_temp._cart;
  begin
    create temp table _cart on commit drop as
      select (e->>'product_id')::uuid as product_id, (e->>'qty')::int as qty
      from jsonb_array_elements(p_items) e;
  exception when others then
    raise exception 'invalid_items';
  end;
  if exists (select 1 from pg_temp._cart where qty is null or qty not between 1 and 1000)
     or (select count(distinct product_id) from pg_temp._cart) <> (select count(*) from pg_temp._cart) then
    raise exception 'invalid_items';
  end if;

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
                    and o.created_at > now() - interval '15 minutes'), 0) as available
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
$function$;
-- create or replace keeps existing grants (authenticated only).

alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;
