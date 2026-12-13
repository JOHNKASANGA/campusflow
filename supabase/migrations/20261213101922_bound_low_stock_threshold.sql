alter table public.products add constraint products_low_stock_max check (low_stock_threshold <= 100000);
