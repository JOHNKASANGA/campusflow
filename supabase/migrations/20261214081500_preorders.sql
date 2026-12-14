-- B2: pre-orders. A vendor can let customers order up to preorder_limit units beyond current
-- stock (stock then goes negative = units owed; restocking pays them back). Ready date is shown
-- to customers. Paid in full like any order.

alter table public.products
  add column preorder boolean not null default false,
  add column preorder_limit integer,
  add column ready_date date,
  add constraint products_preorder_limit_range check (preorder_limit is null or preorder_limit between 1 and 10000),
  add constraint products_preorder_needs_limit check (not preorder or preorder_limit is not null);

grant insert (preorder, preorder_limit, ready_date), update (preorder, preorder_limit, ready_date)
  on public.products to authenticated;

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
  v_name text;
  v_phone text;
  r record;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'invalid_items';
  end if;

  select p.full_name, p.phone into v_name, v_phone from public.profiles p where p.id = v_uid;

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

  -- Available = stock − units held by unpaid orders (15 min) + the pre-order allowance, if on.
  for r in
    select c.product_id, c.qty,
      coalesce((select sum(m.qty_change) from public.inventory_movements m where m.product_id = c.product_id), 0)
      - coalesce((select sum(oi.qty) from public.order_items oi join public.orders o on o.id = oi.order_id
                  where oi.product_id = c.product_id and o.status = 'pending'
                    and o.created_at > now() - interval '15 minutes'), 0)
      + case when p.preorder then coalesce(p.preorder_limit, 0) else 0 end as available
    from pg_temp._cart c join public.products p on p.id = c.product_id
  loop
    if r.available < r.qty then raise exception 'insufficient_stock'; end if;
  end loop;

  select sum(p.price_kobo::bigint * c.qty) into v_total
    from public.products p join pg_temp._cart c on c.product_id = p.id;
  if v_total > 1000000000 then raise exception 'total_too_large'; end if;

  insert into public.orders (id, customer_id, vendor_id, status, total_kobo, paystack_reference, customer_name, customer_phone)
    values (v_order_id, v_uid, p_vendor_id, 'pending', v_total::int, v_ref, v_name, v_phone);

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

create or replace function public.confirm_payment(p_reference text, p_amount_kobo bigint)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  o record;
  v_short boolean;
  v_cogs bigint;
begin
  select id, vendor_id, status, total_kobo into o
    from public.orders where paystack_reference = p_reference
    for update;
  if not found then return 'not_found'; end if;
  if o.status in ('paid', 'fulfilled') then return 'already_paid'; end if;
  if p_amount_kobo is distinct from o.total_kobo::bigint then
    -- Money was taken but does not match: leave unpaid, flag for the vendor to resolve.
    update public.orders set needs_attention = true where id = o.id;
    return 'amount_mismatch';
  end if;

  perform 1 from public.products p
    where p.id in (select oi.product_id from public.order_items oi where oi.order_id = o.id)
    for update;
  -- Short = more units than stock plus the pre-order allowance (pre-orders within it are expected).
  select exists (
    select 1 from public.order_items oi join public.products p on p.id = oi.product_id
    where oi.order_id = o.id
      and oi.qty > coalesce((select sum(m.qty_change) from public.inventory_movements m
                             where m.product_id = oi.product_id), 0)
                   + case when p.preorder then coalesce(p.preorder_limit, 0) else 0 end
  ) into v_short;

  select coalesce(sum(oic.unit_cost_kobo::bigint * oi.qty), 0) into v_cogs
    from public.order_items oi
    join public.order_item_costs oic on oic.order_item_id = oi.id
    where oi.order_id = o.id;

  update public.orders
    set status = 'paid', paid_at = now(), needs_attention = (v_short or v_cogs > 2147483647)
    where id = o.id;

  insert into public.inventory_movements (product_id, qty_change, reason, ref_order_id)
    select oi.product_id, -oi.qty, 'sale', o.id
    from public.order_items oi where oi.order_id = o.id;

  if o.total_kobo > 0 then
    insert into public.ledger_entries (vendor_id, type, amount_kobo, description, ref_order_id)
      values (o.vendor_id, 'sale', o.total_kobo, 'Online order ' || p_reference, o.id);
  end if;

  -- COGS above the ledger's integer range is not recorded (order is flagged instead of a wrong figure).
  if v_cogs > 0 and v_cogs <= 2147483647 then
    insert into public.ledger_entries (vendor_id, type, amount_kobo, description, ref_order_id)
      values (o.vendor_id, 'cogs', v_cogs::int, 'Cost of goods, order ' || p_reference, o.id);
  end if;

  return 'paid';
end;
$function$;
-- create or replace keeps existing grants (service_role only).
