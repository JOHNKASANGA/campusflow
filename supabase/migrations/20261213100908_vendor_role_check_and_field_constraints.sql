-- Field checks in the database, so direct API calls cannot bypass app validation.
alter table public.profiles
  add constraint profiles_full_name_len check (full_name is null or char_length(full_name) between 2 and 80),
  add constraint profiles_phone_format check (phone is null or phone ~ '^\+?[0-9]{10,15}$');

alter table public.vendors
  add constraint vendors_store_name_len check (char_length(store_name) between 2 and 60),
  add constraint vendors_whatsapp_format check (whatsapp_number is null or whatsapp_number ~ '^234[789][01][0-9]{8}$');

-- Only accounts with role 'vendor' may create or edit a store.
drop policy "vendor owner insert" on public.vendors;
create policy "vendor owner insert" on public.vendors for insert to authenticated with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'vendor'));

drop policy "vendor owner update" on public.vendors;
create policy "vendor owner update" on public.vendors for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'vendor'));
