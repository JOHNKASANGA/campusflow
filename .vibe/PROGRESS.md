# Progress

- 2026-12-11: Supabase project created (eu-west-2). Phase 1 schema + RLS migration applied; signup trigger EXECUTE revoked from API roles. Security advisor: 0 issues.
- 2026-12-13: Next.js app scaffolded in cloud workspace; project memory and verifier agents set up.

- 2026-12-13: Repo pushed to github.com/JOHNKASANGA/campusflow. Slice 1 implemented; spec-reviewer PASS, security-auditor PASS (round 2), test-runner PASS (round 2). Committed.

- 2026-12-13: Migration 20261213095605 applied: authenticated has UPDATE on profiles (full_name, phone) only; role UPDATE = false; order insert blocks prefilled payment fields. Security advisor: 0 issues. Slice 1 ticked.

- 2026-12-13: supabase.co now reachable from workspace; /api/health returns {db:"ok"} live.

- 2026-12-13: Slice 2 (auth) done — 3 verify rounds; final: test-runner, security-auditor, spec-reviewer all PASS. 33 tests. Live: /vendor guard, callback failure path, generic login error, role=admin rejected.

- 2026-12-13: Migration 20261213100908 applied: vendors insert/update require role='vendor'; CHECK constraints on profiles (name, phone) and vendors (store name, whatsapp 234XXXXXXXXXX). Live rolled-back test: customer store insert denied, vendor ok, spoof owner denied, bad whatsapp/bad signup fields rejected.

- 2026-12-13: Slice 3 (vendor store setup) done — test-runner, security-auditor, spec-reviewer PASS round 1. 42 tests.

- 2026-12-13: Migration 20261213101245 (product name/threshold checks). Live rolled-back test: own restock ok, other vendor's restock denied, client 'sale' movement denied, insert into other store denied, update of other vendor's product no-op, blank name rejected, stock view sums movements.

- 2026-12-13: Slice 4 round 1: test-runner PASS; spec FAIL (setProductActive ignored errors; lowStock accepted 1e2) — fixed; security FAIL 2 MED (cost_price public; stock-view overflow via huge qty) — fixed by migration 20261213101746: product_costs owner-only table, qty bounds, restock>0, bigint stock view, price 1..1e9 kobo, no product delete, client movements can't set ref_order_id. Live rolled-back test confirms all. Advisor 0.

- 2026-12-13: Slice 4 (products) done — 3 rounds; final test-runner, security-auditor, spec-reviewer PASS. Migration 20261213101922 bounds low_stock_threshold. 64 tests.

- 2026-12-13: Migration 20261213102100: inventory_movements readable by owner only; public stock via storefront_stock(uuid[]) security definer fn (active products only, ≤500 ids). Live rolled-back test: anon/customer read 0 movements; owner reads own; fn returns stock for active products only. Advisor: 2 WARN (intended, anon/authenticated can execute storefront_stock).

- Note: getStorefront selects vendors.whatsapp_number (not rendered) as prep for slice 9 wa.me links.

- 2026-12-13: Slice 5 (storefront) done — test-runner, security-auditor, spec-reviewer PASS round 1. 69 tests.

## Current step
Slice 6 (checkout) — planning.

## Open items
- User (Supabase dashboard): Auth > URL Configuration — Site URL + Redirect URL <site>/auth/callback (localhost now, Vercel later); min password length 8; review rate limits.
- Real signup → email → callback flow not yet tested end-to-end (needs a real inbox).
