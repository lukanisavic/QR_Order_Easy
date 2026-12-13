# Handoff: F034 — Stolovi: dodaj, preimenuj, obriši

## Status
COMPLETE

## Assertions covered
AS-082: PASS — add one gives "Sto N" with smallest free number (unit + e2e)
AS-083: PASS — bulk add 1..50, invalid/over-50 rejected (unit + e2e)
AS-084: PASS — rename with validation (unit + e2e)
AS-095: PASS — delete after confirmation dialog (unit + e2e)

## Files changed
src/lib/tables/tables.ts
src/app/panel/stolovi/actions.ts
src/app/panel/stolovi/page.tsx
src/components/panel/tables-section.tsx
src/components/panel/tables-manager.tsx
messages/sr.json
messages/en.json
tests/unit/AS-082-tables-logic.test.ts
tests/unit/AS-082-tables-action.test.ts
tests/unit/AS-082-tables-ui.test.tsx
tests/unit/AS-034-area-pages.test.tsx
tests/e2e/AS-082.spec.ts

## Commands run
`npx vitest run --coverage` (0, 89 files / 583 tests)
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npx playwright test tests/e2e/AS-082.spec.ts` (0, desktop + pixel-7)
`CI run 49154286894 on afa040b (jobs verify + e2e) success`

## Decisions made
- No migration/RLS change: tables table and owner-only RLS already exist (F010/F011); ci-rls-mutation.sh untouched.
- Next free number = smallest unused positive integer (fills gaps); name "Sto N".
- Cap of 50 per bulk add enforced (FUNKCIONALNE-ODLUKE #11) even though AS-183 belongs to F101.
- Owner only (staff forbidden); every write filtered by id AND venue_id; revalidate /panel/stolovi only.
- Page wrapped in PageGuard; Suspense skeleton; section is a server component.

## Out-of-scope work needed
- F100: block deleting a table with an active order (currently delete cascades orders via FK).
- F101/AS-183: dedicated tests for max-50 rule (basic enforcement already present).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: smallest-free-number semantics for "sljedeći slobodan broj".

## Notes for the next worker
Manual 3-step (done by e2e on local server): 1) owner opens /panel/stolovi, clicks "Dodaj jedan sto" -> Sto 1; 2) enters 3, "Dodaj stolove" -> Sto 2..4, rename Sto 2 to Terasa; 3) delete Sto 3 with confirmation. Other venue's table untouched. No MCP tools used.
