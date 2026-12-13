# Plan

Deadline: demo on Tue 2026-12-15. Each slice is end-to-end and testable alone.

- [x] 0. Database schema (Phase 1 tables, RLS, signup trigger) — applied 2026-12-11
- [ ] 1. Skeleton: env setup, Supabase clients (browser/server/admin), test runner, `/api/health` checks DB reachable
- [ ] 2. Auth: signup with role, login, logout, server-side guard on `/vendor/*`
- [ ] 3. Vendor store setup: create/edit store (vendors row)
- [ ] 4. Products: add/edit/deactivate products, restock (inventory movement), stock from `product_stock`
- [ ] 5. Storefront: public list of stores and products with stock
- [ ] 6. Checkout: cart → pending order + items → Paystack initialize (test) → redirect
- [ ] 7. Paystack webhook: verify signature, recompute total, mark paid, write sale movements + ledger sale/COGS, idempotent
- [ ] 8. Vendor dashboard: sales, COGS, expenses (manual entry), profit, low stock
- [ ] 9. WhatsApp click-to-chat links + deploy to Vercel (pre-deploy gate)
- [ ] 10. Stretch: pre-orders
