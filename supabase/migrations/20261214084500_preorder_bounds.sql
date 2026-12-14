-- B2b: bounds for the pre-order fields in the database too.
alter table public.products
  add constraint products_ready_date_range check (ready_date is null or ready_date between date '2026-01-01' and date '2100-01-01'),
  add constraint products_preorder_fields_only_when_on check (preorder or (preorder_limit is null and ready_date is null));
