# Handoff: F166 — Sto nije „slobodan“ kad pozivi nisu učitani

## Status
COMPLETE

## Assertions covered
AS-136: PASS — a table is never shown free while calls are not loaded; shows error and retry, busy after a successful reload; all six order statuses are covered by a parameterised test.
AS-133: PASS — ServiceRequestList shows loaded requests even if the orders load failed.

## Files changed
src/components/staff/staff-orders-provider.tsx
src/components/staff/tables-grid.tsx
src/components/staff/service-request-card.tsx
tests/unit/AS-135-AS-136-tables-overview.test.tsx
tests/unit/AS-138-AS-139-owner-orders.test.tsx
missions/20261212-224210/handoffs/F166-handoff.md

## Commands run
`npx vitest run tests/unit/AS-135-AS-136-tables-overview.test.tsx` (0)
Revert check (git stash of src/components): the 2 new tests fail without the fix (1)
`npm test` (0) — 172 files, 1294 tests, branches 91.33%
`npm run typecheck` (0)
`npx eslint src tests` (0)

## Decisions made
- The provider exposes `requestsReady` in the context. TablesGrid shows error and retry when orders are ready but calls are not, and shows tiles only when both are ready.
- ServiceRequestList no longer depends on `load.kind`.
- No live tests were touched, so no live DB data was created.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
Test mocks of useStaffOrders must now include `requestsReady`.
