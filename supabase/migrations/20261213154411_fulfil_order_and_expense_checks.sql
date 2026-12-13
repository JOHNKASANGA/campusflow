-- Only the store's owner can move their own order from paid to fulfilled (delivered).
create function public.fulfil_order(p_order_id uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders o set status = 'fulfilled'
  where o.id = p_order_id and o.status = 'paid'
    and exists (select 1 from public.vendors v where v.id = o.vendor_id and v.owner_id = auth.uid());
  return found;
end;
$$;
revoke all on function public.fulfil_order(uuid) from public, anon;
grant execute on function public.fulfil_order(uuid) to authenticated;

-- Bounds on vendor-entered ledger fields.
alter table public.ledger_entries
  add constraint ledger_amount_max check (amount_kobo <= 1000000000),
  add constraint ledger_description_len check (description is null or char_length(description) <= 200);
