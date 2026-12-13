# CampusFlow

Campus marketplace + business tools for student vendors (UNILAG pilot). Customers pay with Paystack; each paid
order updates the vendor's stock and ledger (sale + cost of goods), and vendors see sales, costs, expenses and profit.

Live: https://campusflow-six-opal.vercel.app

## Stack
Next.js 16 (App Router, TypeScript, Tailwind v4) · Supabase (Postgres, Auth, RLS) · Paystack · Vercel (lhr1)

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in the values (see below)
npm run dev                  # http://localhost:3000
npm test                     # vitest
npm run lint && npm run build && npx tsc --noEmit
```

## Environment variables
| Name | Where | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | no |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → API Keys (publishable) | no |
| `NEXT_PUBLIC_SITE_URL` | your site URL (used in email links and WhatsApp messages) | no |
| `SUPABASE_SECRET_KEY` | Supabase → API Keys (secret) — webhook only | **yes** |
| `PAYSTACK_SECRET_KEY` | Paystack → Settings → API Keys (`sk_test_…` for testing) | **yes** |

Secrets go only in `.env.local` (gitignored) or Vercel's environment settings — never in a `NEXT_PUBLIC_` variable.

## External setup
- **Supabase → Authentication → URL Configuration:** Site URL = your site; Redirect URLs include `<site>/auth/callback`.
- **Paystack → Settings → API Keys & Webhooks:** Webhook URL = `<site>/api/paystack/webhook`.
- **Database:** apply `supabase/migrations/*.sql` in order (Supabase CLI or SQL editor).

## Project memory
`.vibe/` holds the spec, rules, plan, progress, decisions and error log. Read it before changing anything.
