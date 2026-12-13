# Errors

Format per entry:
## <date> <slice>
- Symptom:
- Root cause:
- Fix:
- Lesson:

## 2026-12-13 slice 1 (schema from 2026-12-11)
- Symptom: security audit — any logged-in user could update their own profiles.role, including to 'admin'.
- Root cause: "own profile update" RLS policy restricts which row, not which columns; table-level UPDATE was granted to authenticated.
- Fix: migration 20261213095605 revokes table UPDATE, grants UPDATE (full_name, phone) only; also blocks customers pre-filling paystack_reference/paid_at on order insert. Applied 2026-12-13.
- Lesson: RLS limits rows, not columns; use column GRANTs for protected fields.

## 2026-12-13 slice 1 (tests)
- Symptom: route test "client cannot be created" failed with the mocked error even though the route catches it.
- Root cause: `beforeEach(() => mock.mockReset())` returns the mock; vitest treats a returned function as a teardown hook and called the throwing mock after the test.
- Fix: block body `beforeEach(() => { mock.mockReset(); })`.
- Lesson: vitest hooks must not return a function unless it is a cleanup; use block bodies.

## 2026-12-13 slice 4
- Symptom: security audit — any visitor could read every vendor's cost_price_kobo via the REST API; a vendor could overflow the shared stock view with huge qty values.
- Root cause: products is publicly readable for the storefront and RLS limits rows not columns; inventory_movements.qty_change only checked <> 0 and the view cast the sum to integer.
- Fix: migration 20261213101746 — cost moved to owner-only product_costs; qty bounds ±100000; restock must be positive; stock view sums as bigint.
- Lesson: any confidential field on a publicly readable table goes in a separate owner-only table; bound every numeric column in the DB, not just the app.

## 2026-12-13 slice 6
- Symptom: security audit — one account could hold every store's stock forever with unpaid pending orders; spec — failed Paystack starts left stock reserved.
- Root cause: create_order had no per-customer limit; checkout created the order before checking the Paystack key and never released failed orders.
- Fix: migration 20261213151812 — max 3 unpaid orders per customer, 15-min hold, malformed items → invalid_items, cancel_pending_order(); checkout checks the key first and cancels on Paystack failure.
- Lesson: anything that reserves a shared resource needs a per-user cap, an expiry, and a release path on failure.

## 2026-12-13 slice 8
- Symptom: spec review — formatNaira(-2550) printed "₦-26.-50".
- Root cause: Math.floor and % on negative numbers; negatives first became possible with dashboard profit.
- Fix: format the absolute value and prefix the sign; tests for negatives.
- Lesson: money formatters must be tested with negative and zero values.
