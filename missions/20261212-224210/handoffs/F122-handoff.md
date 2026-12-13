# Handoff: F122 — venue_is_live u profiles_select i potpuni testovi neaktivnog lokala

## Status
COMPLETE

## Assertions covered
AS-039: PASS — owner of disabled venue no longer reads staff profiles; full write matrix denied and DB snapshot unchanged
AS-029: PASS — same matrix for pending venue, plus positive controls (active/trial)
AS-045: PASS — same matrix for rejected venue

## Files changed
supabase/migrations/20261213150000_profiles_select_venue_live.sql
scripts/ci-rls-mutation.sh
tests/unit/AS-029-rls-venue-status.test.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; coverage 97.5% stmts)
`npx vitest run tests/unit/AS-029-rls-venue-status.test.ts` (0, 5 passed)
MCP supabase apply_migration profiles_select_venue_live (strengthening only, same SQL as repo migration)
GitHub Actions run 49100375351 on HEAD d6bb486: verify success, e2e success (checked via API)

## Decisions made
- profiles_select owner branch now ANDs private.venue_is_live(); id = auth.uid() branch kept. profiles_update left unchanged (optional in spec; self-row only).
- Non-live test now: rowCounts requires error null; every owner/staff write (insert/update/delete on categories, tables, products, orders, order_items, service_requests, venues, staff profile; staff orders/products/service_requests update) must error or return 0 rows; a full admin snapshot of the venue before/after must be identical (catches any silent write). Delete targets are dependency-free spare rows so an FK error cannot mask a missing policy check.
- Mutation proof stays on CI local stack only (script refuses non-local DB_URL). Restore block updated with new profiles_select; added USING-mutation of profiles_select.
- Mutation table: profiles_select (venue_is_live removed) -> test_AS_039_owner_and_staff_of_disabled_venue_... fails (CI step passes only if the test fails under mutation and passes after restore). Other tables' venue_is_live removal is covered structurally by the snapshot-equality matrix, not by per-policy mutation.
- Live DB was only strengthened (real migration), never weakened.

## Out-of-scope work needed
- FU-3 and FU-4 items from M2-scrutiny.md (other features F123/F124).
- Per-policy mutations for the other 20+ policies were not added to the script (not required; matrix covers them).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Did not run the local-stack mutation here (no local stack); relied on the CI verify job, which succeeded.

## Notes for the next worker
Supabase MCP used for apply_migration. Tests use live DB locally and local stack in CI.
