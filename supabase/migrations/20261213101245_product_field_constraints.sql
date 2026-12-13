alter table public.products
  add constraint products_name_len check (char_length(btrim(name)) between 2 and 80),
  add constraint products_low_stock_nonneg check (low_stock_threshold >= 0);
