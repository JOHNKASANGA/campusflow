-- confirm_payment: flag amount mismatches (left unpaid) and COGS beyond the ledger's integer range
-- (order flagged, no wrong COGS written) instead of only logging / silently capping.
create or replace function public.confirm_payment(p_reference text, p_amount_kobo bigint)
returns text
language plpgsql security definer set search_path = '' as $$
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
  select exists (
    select 1 from public.order_items oi
    where oi.order_id = o.id
      and oi.qty > coalesce((select sum(m.qty_change) from public.inventory_movements m
                             where m.product_id = oi.product_id), 0)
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
$$;

-- Grants repeated so this file is self-contained if the function is ever dropped and recreated.
revoke all on function public.confirm_payment(text, bigint) from public, anon, authenticated;
grant execute on function public.confirm_payment(text, bigint) to service_role;
