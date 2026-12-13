-- B1b: the orders name check trims like profiles_full_name_len does, so a profile name padded
-- with spaces (valid there) can't make create_order fail on the snapshot.
alter table public.orders drop constraint orders_customer_name_len;
alter table public.orders add constraint orders_customer_name_len
  check (customer_name is null or char_length(btrim(customer_name)) <= 80);
