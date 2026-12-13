# Plan

Deadline: demo on Tue 2026-12-15. Each slice is end-to-end and testable alone.

- [x] 0. Database schema (Phase 1 tables, RLS, signup trigger) — applied 2026-12-11
- [x] 1. Skeleton: env setup, Supabase clients (browser/server), test runner, `/api/health` checks DB reachable
- [x] 2. Auth: signup with role, login, logout, server-side guard on `/vendor/*`
- [x] 3. Vendor store setup: create/edit store (vendors row)
- [x] 4. Products: add/edit/deactivate products, restock (inventory movement), stock from `product_stock`
- [ ] 5. Storefront: public list of stores and products with stock
- [ ] 6. Checkout: cart → pending order + items → Paystack initialize (test) → redirect
- [ ] 7. Paystack webhook (adds server-only admin Supabase client): verify signature, recompute total, mark paid, write sale movements + ledger sale/COGS, idempotent
- [ ] 8. Vendor dashboard: sales, COGS, expenses (manual entry), profit, low stock
- [ ] 9. WhatsApp click-to-chat links + deploy to Vercel (pre-deploy gate)
- [ ] 10. Stretch: pre-orders

## Follow-ups from audits
- User (dashboard): Auth > Email min password length 8; review Auth rate limits; optional CAPTCHA before pilot.
- Slice 5: inventory_movements is publicly readable (exposes vendor sales volume). Restrict reads to owner and serve public stock via a narrow function/route.
- Slice 7: vendors.paystack_subaccount is publicly readable AND writable by the vendor via direct API (table-level INSERT/UPDATE); restrict with column grants (saveStore upsert sends owner_id, so grant must include it or split insert/update); move to owner-only before live Paystack. Webhook must recompute price from products and cost from product_costs (secret key), reading cost via a lib/marketplace function (module boundary).
- Tests to add: getMyStore (row / null / error), store name boundary 2 and 60 chars; products.ts toProduct (array/object/null cost); updateProduct cost-upsert failure; createProduct product-insert failure; price > ₦10M rejected.
- Later migration: use char_length(btrim(...)) in store_name/full_name checks (whitespace-only names via direct API).
- Before checkout (slice 6/7): stock check-then-insert is not atomic; add a locking DB function or trigger enforcing stock >= 0 for sales AND adjustments.
- Before slice 6: order_items.unit_cost_kobo readable by customers (own orders) — move to owner-only table or column grants before checkout writes it.
- Hardening migration (pre-deploy): revoke all on product_costs from anon; revoke delete/truncate on product_costs from authenticated; column-level UPDATE grant on products (name, price_kobo, low_stock_threshold, active).
- Before deploy: optional rate limit/cache on /api/health; add app/vendor/error.tsx for friendly DB-error page.
