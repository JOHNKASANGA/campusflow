create type public.user_role as enum ('vendor','customer','admin');
create type public.movement_reason as enum ('restock','sale','adjustment');
create type public.order_status as enum ('pending','paid','fulfilled','cancelled');
create type public.ledger_type as enum ('sale','cogs','expense','refund');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  store_name text not null,
  whatsapp_number text,
  paystack_subaccount text,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  name text not null,
  price_kobo integer not null check (price_kobo >= 0),
  cost_price_kobo integer not null default 0 check (cost_price_kobo >= 0),
  low_stock_threshold integer not null default 5,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.products(vendor_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id),
  vendor_id uuid not null references public.vendors(id),
  status public.order_status not null default 'pending',
  total_kobo integer not null default 0 check (total_kobo >= 0),
  paystack_reference text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on public.orders(customer_id);
create index on public.orders(vendor_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  qty integer not null check (qty > 0),
  unit_price_kobo integer not null check (unit_price_kobo >= 0),
  unit_cost_kobo integer not null default 0 check (unit_cost_kobo >= 0)
);
create index on public.order_items(order_id);
create index on public.order_items(product_id);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  qty_change integer not null check (qty_change <> 0),
  reason public.movement_reason not null,
  ref_order_id uuid references public.orders(id),
  created_at timestamptz not null default now()
);
create index on public.inventory_movements(product_id);
create index on public.inventory_movements(ref_order_id);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  type public.ledger_type not null,
  amount_kobo integer not null check (amount_kobo > 0),
  description text,
  ref_order_id uuid references public.orders(id),
  entry_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.ledger_entries(vendor_id);
create index on public.ledger_entries(ref_order_id);

create view public.product_stock with (security_invoker = true) as
  select p.id as product_id, p.vendor_id, coalesce(sum(m.qty_change),0)::integer as stock
  from public.products p
  left join public.inventory_movements m on m.product_id = p.id
  group by p.id, p.vendor_id;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    case when new.raw_user_meta_data->>'role' = 'vendor' then 'vendor'::public.user_role else 'customer'::public.user_role end,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone'
  );
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.vendors enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.ledger_entries enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "vendors public read" on public.vendors for select to anon, authenticated using (true);
create policy "vendor owner insert" on public.vendors for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "vendor owner update" on public.vendors for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy "products read" on public.products for select to anon, authenticated using (
  active or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));
create policy "products owner write" on public.products for all to authenticated
  using (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));

create policy "movements public read" on public.inventory_movements for select to anon, authenticated using (true);
create policy "movements owner insert" on public.inventory_movements for insert to authenticated with check (
  reason <> 'sale' and exists (select 1 from public.products p join public.vendors v on v.id = p.vendor_id
    where p.id = product_id and v.owner_id = (select auth.uid())));

create policy "orders read" on public.orders for select to authenticated using (
  customer_id = (select auth.uid())
  or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));
create policy "orders customer insert" on public.orders for insert to authenticated with check (
  customer_id = (select auth.uid()) and status = 'pending');

create policy "order items read" on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and (
    o.customer_id = (select auth.uid())
    or exists (select 1 from public.vendors v where v.id = o.vendor_id and v.owner_id = (select auth.uid())))));
create policy "order items customer insert" on public.order_items for insert to authenticated with check (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()) and o.status = 'pending'));

create policy "ledger owner read" on public.ledger_entries for select to authenticated using (
  exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));
create policy "ledger owner expense insert" on public.ledger_entries for insert to authenticated with check (
  type = 'expense' and exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = (select auth.uid())));
