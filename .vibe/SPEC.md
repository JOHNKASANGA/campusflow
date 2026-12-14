# CampusFlow

## Purpose
Business-growth platform for student-owned campus businesses: a campus marketplace plus the operational tools vendors lack (sales/expense tracking, inventory, customer retention, pre-orders, collective purchasing). A paid order automatically updates the vendor's ledger and stock, connecting demand, records and purchasing in one system.

## Users
- Vendor: student business owner. Runs a storefront, products, stock, expenses, dashboard.
- Customer: student buyer. Browses stores, orders, pays.
- Admin: platform operator (no UI in MVP).

## Core features (MVP — demo due Tue 2026-12-15)
1. Auth with role (vendor / customer).
2. Vendor store + product management, stock as a movement log.
3. Public storefront and checkout via Paystack (test mode).
4. Paystack webhook: verified payment marks order paid and writes sale stock movements + ledger (sale, COGS).
5. Vendor dashboard: sales, COGS, expenses (manual entry), profit, low stock. WhatsApp click-to-chat links.
6. Pre-orders: vendor allows up to N units beyond stock with an optional ready date; paid in full; stock below 0 = owed until restocked. No deposits, no reminders.

## Out of scope (MVP)
- Group buy / collective purchasing (Phase 3, needs supplier partners).
- WhatsApp Business API (pilot uses free wa.me links).
- Paystack live mode and split subaccounts (needs CAC registration).
- CampusFlow holding funds (regulatory: CBN licensing).
- Native apps (PWA/web only).

## Stack
Next.js (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth, RLS) + Paystack.

## Deploy target
Vercel. Supabase project `campusflow` (ref fzizffxjkiuifpoyyolh), org "Competition", region eu-west-2.

## Data stored (sensitive marked *)
- profiles: full_name*, phone*, role
- vendors: store_name, whatsapp_number*, paystack_subaccount
- products (incl. preorder, preorder_limit, ready_date), inventory_movements
- orders (customer_name*, customer_phone* — snapshot for delivery), order_items, paystack_reference
- ledger_entries (vendor financials*)
- Auth credentials are held by Supabase Auth, never in app tables.
