# Handoff: F068 — Automatsko brisanje porudžbina starijih od 7 dana

## Status
COMPLETE

## Assertions covered
AS-141: PASS — live test: old orders (+items) and service_requests deleted, new ones and other venue's new rows kept, daily stats identical before/after

## Files changed
supabase/migrations/20261229100000_retention_cron.sql
tests/unit/AS-141-retention-live.test.ts
missions/20261212-224210/handoffs/F068-handoff.md

## Commands run
`npx vitest run tests/unit/AS-141-retention-live.test.ts` (0)
`npm test` (vitest run --coverage) (0) — branches 91.84%
`npx eslint <new test>` (0)
`npm run typecheck` (0)
MCP: execute_sql (dry-run counts, extension/FK/trigger introspection), apply_migration retention_cron, execute_sql select from cron.job

## Decisions made
- pg_cron was not installed; migration does `create extension pg_cron with schema pg_catalog`.
- Dry run before apply: 3 orders >7 days (all open, none finished-uncounted), 1 old service_request; only FK to orders is order_items (cascade); no delete triggers on orders.
- Logic in public.delete_old_orders() (security definer, EXECUTE only service_role; anon/authenticated rejected) so it is testable; cron job `delete-old-orders` at 0 2 * * * calls it. Job `purge-cron-history` 02:30 UTC removes cron.job_run_details older than 7 days.
- Safety net: finished old orders with stats_counted_at null are counted via private.record_order_stats before deletion; stats tables untouched otherwise.
- Cutoff by created_at < now() - 7 days (includes never-finished orders).
- No src/lib pure function: logic is only a SQL date cutoff.

## Out-of-scope work needed
None. (supabase.types.ts not regenerated; rpc untyped in tests.)

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: wrapper function exposed to service_role only (not private schema) to make live test possible without direct SQL access.

## Notes for the next worker
Manual verification (3 steps): 1) MCP `select jobname, schedule from cron.job` shows both jobs; 2) live test inserts old+new orders and runs rpc delete_old_orders as service role; 3) stats rows compared before/after. Applying the migration live ran no deletion; the live test run did execute the cleanup, so the 3 old open orders and 1 old request in the DB older than 7 days were removed per the rule (test-suite runs also did this). Test venues/users are removed in afterAll.
