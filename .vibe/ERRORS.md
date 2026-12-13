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
- Fix: migration 20261213110000 revokes table UPDATE, grants UPDATE (full_name, phone) only; also blocks customers pre-filling paystack_reference/paid_at on order insert. (Pending apply — needs user confirmation in Supabase prompt.)
- Lesson: RLS limits rows, not columns; use column GRANTs for protected fields.

## 2026-12-13 slice 1 (tests)
- Symptom: route test "client cannot be created" failed with the mocked error even though the route catches it.
- Root cause: `beforeEach(() => mock.mockReset())` returns the mock; vitest treats a returned function as a teardown hook and called the throwing mock after the test.
- Fix: block body `beforeEach(() => { mock.mockReset(); })`.
- Lesson: vitest hooks must not return a function unless it is a cleanup; use block bodies.
