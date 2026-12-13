-- Fix pass F2: tighten table/column privileges (RLS is the main guard; these remove what RLS
-- doesn't cover or what clients never need), trimmed-name checks, no negative stock from
-- vendor adjustments, and a race-safe pending-order cap with a 24h limit.

-- 1. Nothing client-side ever needs TRUNCATE/TRIGGER/REFERENCES (TRUNCATE ignores RLS).
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- 2. anon (logged-out) may only read the public catalogue.
revoke insert, update, delete on all tables in schema public from anon;
revoke all on public.product_costs, public.order_item_costs, public.ledger_entries,
  public.inventory_movements, public.orders, public.order_items, public.profiles from anon;

-- 3. Orders/items/costs are written only by definer functions; nobody deletes history.
revoke insert, update, delete on public.orders, public.order_items, public.order_item_costs from authenticated;
revoke insert, update, delete on public.product_stock from authenticated;
revoke delete on public.profiles, public.product_costs, public.ledger_entries,
  public.inventory_movements, public.products from authenticated;

-- 4. vendors: paystack_subaccount is neither readable nor writable by clients (server sets it later).
revoke select, insert, update on public.vendors from anon, authenticated;
grant select (id, owner_id, store_name, whatsapp_number, created_at) on public.vendors to anon, authenticated;
grant insert (owner_id, store_name, whatsapp_number) on public.vendors to authenticated;
-- owner_id is in the update grant only because upsert(onConflict owner_id) sets it; the
-- policy's WITH CHECK (owner_id = auth.uid()) stops it being changed to anyone else.
grant update (owner_id, store_name, whatsapp_number) on public.vendors to authenticated;

-- 5. products: id/created_at server-set; vendor_id fixed after insert.
revoke insert, update on public.products from authenticated;
grant insert (vendor_id, name, price_kobo, low_stock_threshold, active) on public.products to authenticated;
grant update (name, price_kobo, low_stock_threshold, active) on public.products to authenticated;

-- 6. inventory_movements: append-only, and clients can't set ref_order_id/created_at.
revoke insert, update on public.inventory_movements from authenticated;
grant insert (product_id, qty_change, reason) on public.inventory_movements to authenticated;

-- 7. ledger_entries: clients add expenses only; no ref_order_id/created_at, date within a sane window.
revoke insert, update on public.ledger_entries from authenticated;
grant insert (vendor_id, type, amount_kobo, description, entry_date) on public.ledger_entries to authenticated;
drop policy "ledger owner expense insert" on public.ledger_entries;
create policy "ledger owner expense insert" on public.ledger_entries
  for insert to authenticated
  with check (
    type = 'expense'
    and ref_order_id is null
    and entry_date between current_date - 366 and current_date + 1
    and exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid()))
  );

-- 8. Names can't be whitespace-only (direct API bypassing the app's trim).
alter table public.vendors drop constraint vendors_store_name_len;
alter table public.vendors add constraint vendors_store_name_len
  check (char_length(btrim(store_name)) between 2 and 60);
alter table public.profiles drop constraint profiles_full_name_len;
alter table public.profiles add constraint profiles_full_name_len
  check (full_name is null or char_length(btrim(full_name)) between 2 and 80);

-- 9. A vendor adjustment may not take stock below zero (sales may; those are flagged needs_attention).
create or replace function public.check_adjustment_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock bigint;
begin
  if new.reason = 'adjustment' and new.qty_change < 0 then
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
create trigger movements_adjustment_stock
  before insert on public.inventory_movements
  for each row execute function public.check_adjustment_stock();

-- 10. create_order: per-customer advisory lock so parallel calls can't beat the pending cap,
--     plus a 20-orders-per-24h cap (stops re-creating stock holds every 15 minutes all day).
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
        and o.created_at > now() - interval '15 minutes') >= 3
     or (select count(*) from public.orders o
      where o.customer_id = v_uid and o.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'too_many_pending';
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
