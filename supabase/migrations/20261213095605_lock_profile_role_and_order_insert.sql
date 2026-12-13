-- Users may edit only their name and phone; role is set at signup and changed only by the server.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone) on public.profiles to authenticated;

-- Customers cannot pre-fill payment fields on a new order.
drop policy "orders customer insert" on public.orders;
create policy "orders customer insert" on public.orders for insert to authenticated with check (
  customer_id = (select auth.uid()) and status = 'pending' and paystack_reference is null and paid_at is null);
