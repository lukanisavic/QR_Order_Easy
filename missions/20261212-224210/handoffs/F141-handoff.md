# Handoff: F141 — Reorder RPC validation

## Status
COMPLETE

## Assertions covered
AS-066: PASS — RPC rejects partial/duplicate/foreign-venue/other-venue lists (live-tested, rolled back), accepts correct list; unit tests on migration text pass.

## Files changed
supabase/migrations/20261214081452_reorder_categories_validation.sql
tests/unit/AS-066-reorder-rpc-migration.test.ts
missions/20261212-224210/handoffs/F141-handoff.md

## Commands run
Supabase MCP apply_migration reorder_categories_validation (ok; live version 20261214081452)
Supabase MCP list_migrations (ok)
Supabase MCP execute_sql live behaviour test in a rolled-back DO block (ok)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0, coverage 93.97% stmts)
`npm run build` (0)

## Decisions made
- Function stays SECURITY INVOKER; SELECT ... FOR UPDATE locks all venue category rows (RLS applies); list must equal the venue's full set; row-count mismatch RAISEs (rollback).
- Repo migration filename version set to the live version 20261214081452.
- Live test used the postgres role (bypasses RLS) to check logic; RLS is unchanged.

## Out-of-scope work needed
- Existing repo file supabase/migrations/20261214100000_reorder_categories_rpc.sql has a version different from live (20261214071119). Not renamed; rename if `supabase db push` drift matters.
- Local e2e not re-run (DB-only change, no UI change).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Static migration-text unit tests plus a live DB test instead of a DB-connected vitest, since no test DB harness exists.

## Notes for the next worker
Error codes: 22023 for invalid input, P0001 for row count mismatch; app actions map any RPC error to "generic".
