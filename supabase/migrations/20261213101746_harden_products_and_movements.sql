-- 1. Cost prices are confidential: move them to an owner-only table.
--    (products is publicly readable for the storefront; RLS limits rows, not columns.)
create table public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost_price_kobo integer not null default 0 check (cost_price_kobo between 0 and 1000000000)
);
insert into public.product_costs (product_id, cost_price_kobo)
  select id, cost_price_kobo from public.products;
alter table public.product_costs enable row level security;

create policy "product costs owner read" on public.product_costs for select to authenticated using (
  exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
          where p.id = product_id and v.owner_id = (select auth.uid())));
create policy "product costs owner insert" on public.product_costs for insert to authenticated with check (
  exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
          where p.id = product_id and v.owner_id = (select auth.uid())));
create policy "product costs owner update" on public.product_costs for update to authenticated
  using (exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
                 where p.id = product_id and v.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
                      where p.id = product_id and v.owner_id = (select auth.uid())));

alter table public.products drop column cost_price_kobo;

-- 2. Price bounds: at least 1 kobo (Paystack cannot charge 0), at most ₦10,000,000.
alter table public.products drop constraint products_price_kobo_check;
alter table public.products add constraint products_price_range check (price_kobo between 1 and 1000000000);

-- 3. Products are never deleted (keeps order and stock history).
drop policy "products owner write" on public.products;
create policy "products owner insert" on public.products for insert to authenticated
  with check (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));
create policy "products owner update" on public.products for update to authenticated
  using (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));

-- 4. Movement bounds so a direct API call cannot overflow the stock sum; restocks must add stock;
--    clients cannot link their movements to orders (only the server does, for sales).
alter table public.inventory_movements
  add constraint movements_qty_bounds check (qty_change between -100000 and 100000),
  add constraint movements_restock_positive check (reason <> 'restock' or qty_change > 0);

drop policy "movements owner insert" on public.inventory_movements;
create policy "movements owner insert" on public.inventory_movements for insert to authenticated with check (
  reason <> 'sale' and ref_order_id is null
  and exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
              where p.id = product_id and v.owner_id = (select auth.uid())));

drop view public.product_stock;
create view public.product_stock with (security_invoker = true) as
  select p.id as product_id, p.vendor_id, coalesce(sum(m.qty_change), 0)::bigint as stock
  from public.products p
  left join public.inventory_movements m on m.product_id = p.id
  group by p.id, p.vendor_id;
