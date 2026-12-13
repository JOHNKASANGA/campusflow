-- Stock history is private to the product's owner (it reveals sales volume).
drop policy "movements public read" on public.inventory_movements;
create policy "movements owner read" on public.inventory_movements for select to authenticated using (
  exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
          where p.id = product_id and v.owner_id = (select auth.uid())));

-- The storefront gets only the current stock number, only for active products.
-- SECURITY DEFINER on purpose (bypasses the owner-only movements policy); the Supabase
-- advisor warning about anon-executable definer functions is expected for this function.
create function public.storefront_stock(product_ids uuid[])
returns table (product_id uuid, stock bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(sum(m.qty_change), 0)::bigint
  from public.products p
  left join public.inventory_movements m on m.product_id = p.id
  where p.id = any(product_ids) and p.active and cardinality(product_ids) <= 500
  group by p.id
$$;
revoke all on function public.storefront_stock(uuid[]) from public;
grant execute on function public.storefront_stock(uuid[]) to anon, authenticated;
