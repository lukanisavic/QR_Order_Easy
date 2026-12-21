# Handoff: F067 — Dnevna statistika koja ostaje zauvijek

## Status
COMPLETE

## Assertions covered
AS-142: PASS — live test: stats rows survive deletion of orders and order_items; read access owner/superadmin only; no writes by owner/staff/anon; counted once
AS-153: PASS — live test: weekly (Mon-start) and monthly totals from daily rows for dates months old; Podgorica-day boundary; unit tests for aggregation and error branches

## Files changed
supabase/migrations/20261228100000_daily_stats.sql
src/lib/supabase/database.types.ts
src/lib/stats/aggregate.ts
src/lib/stats/fetch.ts
tests/unit/AS-142-AS-153-daily-stats-live.test.ts
tests/unit/AS-153-stats-aggregate.test.ts
missions/20261212-224210/handoffs/F067-handoff.md

## Commands run
Supabase MCP apply_migration (daily_stats, daily_stats_trigger_definer) — ok; generate_typescript_types; execute_sql (leftover check: 0 test venues/users)
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (1: one unrelated flaky test, AS-155-venue-settings-ui.test.tsx test_AS_156_existing_logo_is_shown_and_removal_needs_confirmation; 1432 passed. Coverage report not emitted because of that failure)
`npx vitest run tests/unit/AS-155-venue-settings-ui.test.tsx` (0, 13 passed on rerun)
`npx vitest run tests/unit/AS-142-AS-153-daily-stats-live.test.ts tests/unit/AS-153-stats-aggregate.test.ts` (0)

## Decisions made
- Tables daily_venue_stats and daily_product_stats have no FK to orders (only venues, on delete cascade), so F068 deleting orders cannot touch them; teardown deleting venues cascades.
- Day = Europe/Podgorica date of the served_at / rejected_at moment. orders_count = served + rejected (finished orders); serve_seconds_sum = served_at - created_at; product quantities only for served orders (by name_snapshot).
- Idempotency: new orders.stats_counted_at marker, set by a BEFORE trigger (orders_stats_trg, runs after orders_flow_trg) on transition to served/rejected; clients cannot change it. Replays or status reverts via service role do not double count. One-time backfill of existing finished orders included.
- Trigger and record function are SECURITY DEFINER in private schema; stats tables have SELECT-only RLS for owner of that venue and superadmin, writes revoked from authenticated/anon.
- Migration applied live in two MCP steps (daily_stats, then daily_stats_trigger_definer which makes the trigger function SECURITY DEFINER); the repo file already contains the final form.
- database.types.ts patched by hand to match generated types (added the two tables and orders.stats_counted_at) rather than overwriting the file.
- No UI (page) was added, so no e2e spec / PageGuard changes; the stats page is F103.

## Out-of-scope work needed
- F103 owner stats page should use fetchVenueStats / fetchProductStats from src/lib/stats/fetch.ts.
- F068 (7-day deletion) must not delete from daily_* tables; none are needed.
- Noticed: live orders has table_name/idempotency_key columns not visible in the repo's migrations listing (only live); local CI supabase may differ — not touched.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: counted orders_count as finished (served + rejected) orders and used the finish day (not creation day) as the stats day.

## Notes for the next worker
Manual verification (3 steps, done via live test): 1) serve an order with items through set_order_status as owner; 2) read daily_venue_stats/daily_product_stats as owner (rows present); 3) delete the order as service role and re-read: same rows. Test data check after run: 0 leftover F067 venues, 0 test-f067 users, 0 orphan stats rows.
