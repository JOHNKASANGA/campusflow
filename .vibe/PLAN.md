# Plan

Deadline: demo on Tue 2026-12-15. Each slice is end-to-end and testable alone.

- [x] 0. Database schema (Phase 1 tables, RLS, signup trigger) — applied 2026-12-11
- [x] 1. Skeleton: env setup, Supabase clients (browser/server), test runner, `/api/health` checks DB reachable
- [x] 2. Auth: signup with role, login, logout, server-side guard on `/vendor/*`
- [x] 3. Vendor store setup: create/edit store (vendors row)
- [x] 4. Products: add/edit/deactivate products, restock (inventory movement), stock from `product_stock`
- [x] 5. Storefront: public list of stores and products with stock
- [x] 6. Checkout: cart → pending order + items (create_order DB fn) → Paystack initialize (test) → redirect; order page
- [x] 7. Paystack webhook (adds server-only admin Supabase client): verify signature, check paid amount equals the stored order total (from create_order), mark paid, write sale movements + ledger sale/COGS, idempotent
- [x] 7b. UI pass: dark modern theme (Paystack-like navy + blue/green accents), shared layout + nav, reusable components, all pages restyled
- [x] 8. Vendor dashboard: sales, COGS, expenses (manual entry), profit, low stock
- [x] 9. WhatsApp click-to-chat links + deploy to Vercel (pre-deploy gate)
- [x] 10. Pre-orders (B2, 2026-12-14)

## Follow-ups from audits
- User (dashboard): Auth > Email min password length 8; enable leaked-password protection; review Auth rate limits; optional CAPTCHA before pilot. Vercel: add PAYSTACK_SECRET_KEY + SUPABASE_SECRET_KEY (Sensitive, Production). Paystack test webhook URL. Supabase Site URL + Redirect URL.
- [x] DONE (F2) Before live Paystack (split payouts): vendors.paystack_subaccount is publicly readable AND writable by the vendor via direct API (table-level INSERT/UPDATE); restrict with column grants (saveStore upsert sends owner_id, so grant must include it or split insert/update); move to owner-only before live Paystack.
- [x] DONE (F4) Tests to add: listStoreOrders + getLedgerSummary/listRecentExpenses query shape; validateExpense >₦10M / >200 chars / missing date; addExpense with no store; getMyStore (row / null / error), store name boundary 2 and 60 chars; products.ts toProduct (array/object/null cost); updateProduct cost-upsert failure; createProduct product-insert failure; price > ₦10M rejected; storefront error branches (store/products/listStores); getOrder (null/error/embed shapes); paystack non-JSON/timeout; parseCart 50-line cap.
- [x] DONE (F2) Later migration: use char_length(btrim(...)) in store_name/full_name checks (whitespace-only names via direct API).
- [x] DONE (F2) Vendor stock adjustments can take stock negative (app check only): enforce stock >= 0 in DB for adjustment movements only (sale movements may go negative and are flagged needs_attention).
- [x] DONE (F2) Hardening migration (pre-deploy): revoke all on product_costs from anon; revoke delete/truncate on product_costs from authenticated; column-level UPDATE grant on products (name, price_kobo, low_stock_threshold, active).
- [x] DONE (F2) Pending-order hardening (post-demo): cap orders created per customer per 24h (single account can re-create holds every 15 min); pg_advisory_xact_lock on customer before the pending count (parallel requests can exceed the cap).
- [x] DONE (F3) Webhook: reject bodies over ~64 KB (413) before reading (Vercel 4.5 MB limit applies meanwhile).
- Payments hardening (post-demo): customer can cancel_pending_order then still pay (flagged needs_attention) — restrict or document.
- [x] DONE (F2) Ledger hardening: vendor expense insert via direct API can set ref_order_id / created_at and far-off entry_date — add `ref_order_id is null` to the insert policy or column grants.
- [x] DONE (F3) friendly error pages: root app/error.tsx + app/global-error.tsx.
- /api/health rate limit/cache — accepted for demo, revisit before pilot (see DECISIONS).

- [x] DONE (F3) Security headers in next.config.ts (X-Frame-Options DENY / frame-ancestors, nosniff, Referrer-Policy) — LOW, slice 9 audit.
- [x] DONE (F4) Tests: getOrder vendors mapping (array/object/null); page hides chat link without valid number.
- RULES bend: orders.getOrder embeds vendors(whatsapp_number) — acceptable, public column.

- Privacy (B1 audit, LOW): contact is stored on pending/cancelled orders too and a vendor can read it via the API; consider moving contact to an owner-only table filled by confirm_payment, and clearing it on cancel / after N days (NDPA minimisation).

- Pre-orders (B2 audit, LOW): customers pay in full with no enforced ready date or refund path — consider flagging overdue pre-orders (ready_date passed, stock still negative) to the vendor. Public storefront_stock reveals units owed (negative stock); clamp at 0 and return available from the DB if that matters. Pre-order logic in create_order/confirm_payment is covered by live rolled-back SQL tests only, not repeatable automated tests.

## User-reported issues (fix after development is finished — user's instruction)
- [x] FIXED (F1) 2026-12-13 Nav always shows "Log in" even when logged in (nav is static by design for prerendering; needs a session-aware nav part inside <Suspense> with Log out / Dashboard).

## Feature backlog (after development — user's instruction)
- [x] DONE (B1) 2026-12-13 Customer contact on orders: snapshot customer name + phone onto the order at create_order; vendor sees it with a "WhatsApp customer" link.
- [x] DONE (B2) 2026-12-14 Pre-orders.
- Group buy / collective purchasing (SPEC out of scope for MVP).
- Paystack split payouts to vendor subaccounts (needs live Paystack + CAC).
