# Rules

## Commands
- install: `npm install`
- run: `npm run dev`
- test: `npm test` (vitest; tests sit next to the file as `*.test.ts`)
- lint: `npm run lint`
- typecheck: `npx tsc --noEmit` (run after `npm run build`; it generates route/layout types)
- build: `npm run build`

## Conventions
- Folder structure (modular monolith):
  - `app/store/` customer pages, `app/vendor/` vendor pages, `app/api/` route handlers
  - `lib/supabase/` Supabase clients (browser, server, admin)
  - `lib/<module>/` data functions per module: `auth`, `marketplace`, `orders`, `ledger`
  - Writes that span modules or need atomicity (orders + items + costs) go in a SECURITY DEFINER DB function with search_path='' and execute granted only to the roles that need it.
  - Auth pages sit at the app root: `app/login`, `app/signup`, `app/auth/callback`.
  - Every protected page/action calls `requireUser`/`requireVendor` (lib/auth/session.ts); `proxy.ts` is only the first layer.
  - Cache Components is on: runtime data (cookies, searchParams, auth) must be read inside `<Suspense>`.
  - Pages call module functions; a module never queries another module's tables directly.
  - `supabase/migrations/` every schema change as SQL, committed.
  - App-wide utilities that belong to no module (e.g. `lib/health.ts`) sit directly in `lib/`.
- Next.js version in this repo differs from older docs: read `node_modules/next/dist/docs/` before using an API.
- Money is integer kobo everywhere. Never floats.
- Stock is never stored; it is `SUM(inventory_movements.qty_change)` (view `product_stock`).
- No new dependency without asking the user. Install with `--save-exact`.
- UI: Tailwind only, no UI libraries. Use tokens from app/globals.css (@theme) and classes from app/ui/styles.ts; no ad-hoc colours.
- Small functions, typed.
- User is building along: explain each part in 1–3 lines; let the user write core logic when asked.

## Security (non-negotiable)
- Secrets only in env vars; `.env*` gitignored; `.env.example` committed.
- `SUPABASE_SECRET_KEY` and `PAYSTACK_SECRET_KEY` are server-only: never in a `NEXT_PUBLIC_` var, never imported into a client component. Files that read them start with `import "server-only"` (stubbed in vitest via test/server-only-stub.ts).
- Validate and sanitise every external input on the server side.
- Parameterised queries only (Supabase query builder); no string-built SQL.
- Auth checked server side on every protected page, action and route.
- RLS enabled on every table; new tables ship with policies in the same migration.
- Sale/COGS ledger entries, sale stock movements and order status changes are written only by the server (webhook) with the secret key.
- Order totals are computed only by create_order from `products` (never from the client). The webhook verifies the Paystack signature (HMAC SHA512) and confirm_payment requires the paid amount to equal that stored total. Idempotent on order status / `paystack_reference`.
- Errors shown to users carry no stack traces or internals.
- Pin dependency versions; run `npm audit`.

## Lessons (appended from ERRORS.md)
- Money formatters must be tested with negative and zero values.
- Anything that reserves a shared resource needs a per-user cap, an expiry, and a release path on failure.
- Confidential fields never live on a publicly readable table; use a separate owner-only table (e.g. product_costs).
- Bound every numeric column in the DB (CHECK), not just in app validation.
- An RLS UPDATE policy limits rows, not columns. Use column-level GRANTs for fields users must not change (role, status, amounts).
- vitest hooks: use block bodies; a function returned from beforeEach runs as teardown.
