# Plan

Deadline: demo on Tue 2026-12-15. Each slice is end-to-end and testable alone.

- [x] 0. Database schema (Phase 1 tables, RLS, signup trigger) — applied 2026-12-11
- [x] 1. Skeleton: env setup, Supabase clients (browser/server), test runner, `/api/health` checks DB reachable
- [x] 2. Auth: signup with role, login, logout, server-side guard on `/vendor/*`
- [ ] 3. Vendor store setup: create/edit store (vendors row)
- [ ] 4. Products: add/edit/deactivate products, restock (inventory movement), stock from `product_stock`
- [ ] 5. Storefront: public list of stores and products with stock
- [ ] 6. Checkout: cart → pending order + items → Paystack initialize (test) → redirect
- [ ] 7. Paystack webhook (adds server-only admin Supabase client): verify signature, recompute total, mark paid, write sale movements + ledger sale/COGS, idempotent
- [ ] 8. Vendor dashboard: sales, COGS, expenses (manual entry), profit, low stock
- [ ] 9. WhatsApp click-to-chat links + deploy to Vercel (pre-deploy gate)
- [ ] 10. Stretch: pre-orders

## Follow-ups from audits
- Slice 3: vendors insert policy only checks owner_id; add role='vendor' check in WITH CHECK and call requireVendor in the create-store action.
- Slice 3 migration: CHECK constraints on profiles.full_name (2–80) and phone (^\+?[0-9]{10,15}$), nullable-safe; direct Auth API calls bypass app validation.
- User (dashboard): Auth > Email min password length 8; review Auth rate limits; optional CAPTCHA before pilot.
- Slice 5: inventory_movements is publicly readable (exposes vendor sales volume). Restrict reads to owner and serve public stock via a narrow function/route.
- Slice 7: vendors.paystack_subaccount is publicly readable; move to owner-only before live Paystack. Webhook must recompute price/cost from products.
- Before deploy: optional rate limit/cache on /api/health.
