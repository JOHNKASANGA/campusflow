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

- 2026-12-13: Migrations 20261213110704 + 20261213110738: create_order(p_vendor_id, p_items) SECURITY DEFINER (authenticated only) — DB prices, row lock, stock minus 30-min pending reservations, totals ≤ ₦10M, ref cf_<uuid>; order_item_costs vendor-only; order_items.unit_cost_kobo dropped; client insert policies on orders/order_items dropped. Live rolled-back test: over-order/hidden/duplicate refused, price field ignored, last-item reservation blocks 2nd customer, own-store refused, customer sees 0 costs, vendor sees cost, direct insert denied, anon denied.
- PAYSTACK_SECRET_KEY: user will set it in Vercel env at deploy (not shared in chat). Live Paystack call untested until then; checkout returns 'payment not set up' without it.

- 2026-12-13: Slice 6 round 1: test-runner PASS; security FAIL (MED: unlimited pending orders) and spec FAIL (failed checkouts held stock, module-boundary embed, edited applied migration, '00' qty, duplicate uuid regex, no server logs). Fixed: migration 20261213151812 (3-pending cap, 15-min hold, cancel_pending_order, clean invalid_items); checkout checks key first, cancels on failure, logs; 110704 file restored to applied SQL; lib/ids.ts. Live rolled-back test: 4th pending refused, cancel works, other customer cannot cancel, malformed → invalid_items.

- 2026-12-13: Slice 6 (checkout) done — round 2: test-runner, security-auditor, spec-reviewer PASS. 84 tests. Live: anon refused on create_order and cancel_pending_order.

- 2026-12-13: Vercel project campusflow (team omaji2007-7360s-projects, prj_wkf561Abbl1UATDeFOshRN2FyzJh) created from GitHub, Node 22, functions in lhr1. Public env vars set (Supabase URL, publishable key, NEXT_PUBLIC_SITE_URL=https://campusflow-six-opal.vercel.app). First production deploy READY; /api/health {db:ok} live. Workspace cannot reach vercel.app directly; use Vercel MCP web_fetch.
- 2026-12-13: server-only package added (user approved). Migration 20261213152330: orders.needs_attention; confirm_payment(reference, amount) SECURITY DEFINER, service_role only. Live rolled-back test: customer/anon denied; wrong amount → amount_mismatch (stays pending); unknown → not_found; paid → stock 5→3, ledger sale 300000 + cogs 200000; repeat → already_paid; shortage → paid + needs_attention, stock -1.

- 2026-12-13: Slice 7 (webhook) done — rounds: test-runner PASS r1; security PASS r1+r2; spec FAIL r1 (docs, rpc in route, silent COGS cap, missing-key 401) → fixed (migration 20261213152725, confirmPayment in lib, 500+log on missing key) → PASS r3. 98 tests. Proxy skips the webhook route.
- 2026-12-13: User wants a better UI: dark modern, Paystack-like palette, all pages (overrides the default barebones preference for this project).

- 2026-12-13: Slice 7b UI: design tokens in app/globals.css (@theme: bg #011b33, surface #0b2a47, accent #0ba4db, ok #3bb75e, warn #f5a524, bad #ff6b70, radius 8px), DM Sans (@fontsource-variable/dm-sans, user approved), shared app/ui/styles.ts + app/ui/nav.tsx; all pages restyled; store page gets +/- steppers and a sticky Pay bar (display-only total). Screenshots checked at 390px and 1280px.

- 2026-12-13: Slice 7b (UI) done — test-runner PASS; spec FAIL r1 (copy overpromised, contrast, cost ₦0.00) → fixed → PASS r2. Themed 404 added.

- 2026-12-13: User confirmed the live site is public (no Vercel login wall) and signup page renders on iPhone. User wants reported issues logged, not fixed, until development is finished.

- 2026-12-13: Slice 8: migration 20261213154411 (fulfil_order owner-only paid→fulfilled; ledger amount ≤1e9, description ≤200). lib/ledger (summary, validate-expense, addExpense), lib/orders/vendor-orders + markDelivered; /vendor dashboard (period tabs, Sales/COGS/Expenses/Profit, orders with needs_attention + Mark delivered, running low, expenses, store settings). Live rolled-back test: customer/other vendor cannot fulfil; owner can once; vendor ledgers isolated; fake sale and other-store expense denied. REST .or filter OK; anon fulfil_order 401.

- 2026-12-13: Slice 8 done — test-runner PASS, security PASS, spec FAIL r1 (negative naira format, refunds text, log) → fixed → PASS r2. 113 tests.

- 2026-12-13: Slice 9: lib/marketplace/whatsapp.ts (wa.me chat/share links, number format check); store page "Chat on WhatsApp", order page "Message the vendor", dashboard "Share on WhatsApp". Customer contact on orders moved to Feature backlog (user). README rewritten.
- 2026-12-13 Slice 9 verifiers: test-runner PASS (119 tests, 0 audit vulns), security PASS, spec PASS; fixed: no relative link when site URL unset, empty store name greeting, server-only on webhook route.
- 2026-12-13 Pre-deploy gate: git history secret scan clean; only .env.example tracked; .env.example lists all 5 vars the code reads; Vercel has the 3 public vars — PAYSTACK_SECRET_KEY and SUPABASE_SECRET_KEY NOT yet set (user action); Supabase security advisor: 5 WARN for intended SECURITY DEFINER fns (documented) + leaked-password protection disabled (user dashboard toggle); performance: 2 unused-index INFO (ignore). Production: Vercel HTTPS, Next production build, no CORS config; Next default error page (error.tsx pages still an open follow-up).

- 2026-12-13 F1 (fix pass): session-aware nav via getViewer (fails to logged-out, rethrows Next internals, logs outages); duplicate Log out removed. Verifiers: tests PASS, security PASS, spec PASS (2nd round). 126 tests.

- 2026-12-13 F2 (fix pass): migrations fix_pass_db_hardening + _b applied; live rolled-back tests passed (grants, trigger owner/foreign, btrim, ledger window, checkout, 24h cap, upsert path). Verifiers: tests PASS, security PASS, spec PASS; LOWs fixed in _b. 127 tests.

- 2026-12-13 F3 (fix pass): security headers, webhook 64 KB cap (raw-byte HMAC), root + global error pages. Verifiers: tests PASS, security PASS, spec PASS; LOWs fixed. Headers and 413 checked on a local production server.

- 2026-12-13 F4 (fix pass): +33 tests (166 total) covering all PLAN 'Tests to add' items; mutation spot-checks all caught. Verifiers: tests PASS, security PASS, spec PASS (2nd round).

- 2026-12-13 B1 (backlog): customer name + phone snapshot on orders (migrations order_customer_contact + _name_trim, applied and live-tested); dashboard Customer / tel / WhatsApp customer; checkout notice. Verifiers: tests PASS, security PASS, spec PASS (2nd round). 169 tests.

- 2026-12-14 B2 (backlog): pre-orders — migrations preorders + preorder_bounds applied and live-tested (limit, payment not flagged within limit, owed stock, restock, anon storefront). Verifiers: tests PASS, security PASS, spec FAIL→fixed (positive correction while owed, part-pre-order note at checkout, labels, flag text, past dates hidden, docs). 184 tests.

## Current step
Backlog: B1, B2 done. Remaining: group buy (out of MVP scope), split payouts (blocked on live Paystack + CAC). Payments await the user's Vercel keys.

## Open items
- User (Supabase dashboard): Auth > URL Configuration — Site URL + Redirect URL <site>/auth/callback (localhost now, Vercel later); min password length 8; review rate limits.
- Real signup → email → callback flow not yet tested end-to-end (needs a real inbox).
