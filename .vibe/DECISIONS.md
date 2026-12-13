# Decisions

- 2026-12-11 Modular monolith, not microservices: one deploy and one DB; a paid order must update orders, ledger and stock in one transaction; team of 1–3. Modules kept separate so they can be extracted later.
- 2026-12-11 Stack Next.js + TypeScript + Supabase: fastest path to a Tuesday demo; Supabase gives Postgres, Auth, RLS.
- 2026-12-11 PWA/web only: no app store cost, installs on iPhone and Android.
- 2026-12-11 Money as integer kobo: matches Paystack, avoids float rounding.
- 2026-12-11 Stock as `inventory_movements` log + `product_stock` view: audit trail, no drift.
- 2026-12-11 Order items snapshot unit price and cost: later price edits don't rewrite past sales.
- 2026-12-11 No payments table in Phase 1: `orders.paystack_reference` (unique) is enough and gives idempotency.
- 2026-12-11 Server-only writes for sales/COGS/paid status via webhook with secret key; RLS blocks clients.
- 2026-12-11 CampusFlow never holds funds: Paystack split subaccounts later; group buy records commitments only.
- 2026-12-11 Paystack test mode for demo; live needs CAC registration.
- 2026-12-11 WhatsApp: free wa.me click-to-chat for pilot; Cloud API (utility templates) later.
- 2026-12-11 Supabase region eu-west-2 (London), closest available to Lagos.
- 2026-12-13 Admin (secret-key) Supabase client deferred to slice 7: nothing needs it before the webhook; less secret-key surface.
- 2026-12-13 Google font removed, system font stack used: workspace blocks fonts.googleapis.com; barebones; one less external request.
- 2026-12-13 @types/node pinned to 22.x: matches Node 22 runtime; required by vitest peer deps.
- 2026-12-13 All dependency versions pinned exactly (scaffold ranges replaced with installed versions).
