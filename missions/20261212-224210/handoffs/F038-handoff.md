# Handoff: F038 — Deaktivacija i aktivacija QR koda

## Status
COMPLETE

## Assertions covered
AS-092: PASS — owner toggle sets tables.is_active=false (unit + Playwright). The guest-side "kod nije aktivan" message lives in the /m/<token> page, which does not exist yet (F040, which lists AS-092); F038 delivers the owner switch and persisted flag.
AS-093: PASS — reactivation sets is_active=true; token provably unchanged (unit: update payload has only is_active; e2e: tokens identical before/after).

## Files changed
src/lib/tables/tables.ts
src/app/panel/stolovi/actions.ts
src/components/panel/tables-manager.tsx
src/components/panel/tables-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-092-qr-deactivate.test.tsx
tests/e2e/AS-092.spec.ts
tests/unit/AS-082-tables-ui.test.tsx
tests/unit/AS-082-tables-logic.test.ts
tests/unit/AS-085-table-qr.test.tsx
missions/20261212-224210/handoffs/F038-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npx vitest run tests/unit/AS-092 tests/unit/AS-082` (0)
`npx playwright test tests/e2e/AS-092.spec.ts` (0, both projects)
`npm test` (see CI result below)

## Decisions made
- No migration: tables.is_active already exists (F010) and tables_update RLS already restricts to owner of own live venue.
- Server action setTableActiveAction (zod, owner-only, scoped by id + venue_id, revalidatePath, Sentry on errors) following the existing run() pattern.
- UI: status label + toggle button per table row; toast on success/error.
- QR PDF section already filters is_active=true, so inactive tables drop out of the PDF.
- Page already wrapped in PageGuard; no new pages.

## Out-of-scope work needed
- F040 must make /m/<token> show "kod nije aktivan" and block ordering when tables.is_active=false (AS-092 guest half), and work again after reactivation (AS-093). Guest reads need an RPC since anon has no table access.

## Blockers
none

## Autonomous decisions
AUTONOMOUS_DECISION: Did not create the /m/<token> guest route (belongs to F040, which depends on F038 and lists AS-092).

## Notes for the next worker
Manual scenario: 1) log in as owner, open /panel/stolovi; 2) click "Deaktiviraj QR kod za Sto 1" -> status "Neaktivan"; 3) click "Aktiviraj ..." -> "Aktivan", same QR URL. Covered by the Playwright test.

## CI
GitHub Actions run 49165789410 on 94dd239: verify success, e2e success. npm test: 94 files, 620 tests passed.
