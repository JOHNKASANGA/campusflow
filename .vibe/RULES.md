# Rules

## Commands
- install: `npm install`
- run: `npm run dev`
- test: `npm test` (to be added in slice 1)
- lint: `npm run lint`
- typecheck: `npx tsc --noEmit`
- build: `npm run build`

## Conventions
- Folder structure (modular monolith):
  - `app/store/` customer pages, `app/vendor/` vendor pages, `app/api/` route handlers
  - `lib/supabase/` Supabase clients (browser, server, admin)
  - `lib/<module>/` data functions per module: `marketplace`, `orders`, `ledger`
  - Pages call module functions; a module never queries another module's tables directly.
  - `supabase/migrations/` every schema change as SQL, committed.
- Next.js version in this repo differs from older docs: read `node_modules/next/dist/docs/` before using an API.
- Money is integer kobo everywhere. Never floats.
- Stock is never stored; it is `SUM(inventory_movements.qty_change)` (view `product_stock`).
- No new dependency without asking the user. Install with `--save-exact`.
- Barebones: plain Tailwind utility classes, no UI libraries, no extra state libraries.
- Small functions, typed.
- User is building along: explain each part in 1–3 lines; let the user write core logic when asked.

## Security (non-negotiable)
- Secrets only in env vars; `.env*` gitignored; `.env.example` committed.
- `SUPABASE_SECRET_KEY` and `PAYSTACK_SECRET_KEY` are server-only: never in a `NEXT_PUBLIC_` var, never imported into a client component.
- Validate and sanitise every external input on the server side.
- Parameterised queries only (Supabase query builder); no string-built SQL.
- Auth checked server side on every protected page, action and route.
- RLS enabled on every table; new tables ship with policies in the same migration.
- Sale/COGS ledger entries, sale stock movements and order status changes are written only by the server (webhook) with the secret key.
- Webhook verifies Paystack signature (HMAC SHA512) and recomputes order total from `products` before marking paid. Idempotent on `paystack_reference`.
- Errors shown to users carry no stack traces or internals.
- Pin dependency versions; run `npm audit`.

## Lessons (appended from ERRORS.md)
