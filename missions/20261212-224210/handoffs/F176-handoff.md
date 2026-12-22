# Handoff: F176 — Statistika bez odsijecanja na 1000 redova

## Status
COMPLETE

## Assertions covered
AS-150: PASS — live test with 1161 daily_product_stats rows (40 products x 29 days + a last-day-only product): top 10 contains the last-day product; same test FAILS on the old fetch.ts (proved by restoring HEAD version).
AS-153: PASS — week/month totals via SQL RPC match expected buckets (live), existing F067 live test still green; mocked unit tests updated plus a paging test.

## Files changed
supabase/migrations/20261231160000_stats_totals_rpc.sql
src/lib/stats/fetch.ts
src/lib/supabase/database.types.ts
tests/unit/AS-150-AS-153-stats-over-1000-rows-live.test.ts
tests/unit/AS-153-stats-aggregate.test.ts
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-ui.test.tsx

## Commands run
Supabase MCP execute_sql: introspected columns, RLS policy, index of daily_product_stats (0)
Supabase MCP execute_sql: new functions proven in a rolled-back transaction (forced division by zero) (rolled back as intended)
Supabase MCP apply_migration stats_totals_rpc (success; exactly one history entry, same SQL as repo file)
Supabase MCP generate_typescript_types (used as reference; hand-added two function types)
`npx vitest run` new live test on old fetch.ts (1 fail, as expected) and on new code (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (full suite with coverage): 1544 passed, 3 failed in AS-032-login-throttle.test.ts (flaky, unrelated); rerun alone: 7 passed (0)
git push; CI checked via GitHub API

## Decisions made
- Two SECURITY INVOKER SQL functions (stats_product_totals, stats_venue_totals) using date_trunc week (Monday) / month; same RLS as direct table reads. search_path = ''. Execute revoked from public/anon, granted to authenticated only.
- fetch.ts also pages the RPC with .range() in 1000-row pages as a safety net (rows are per period x product, could still exceed 1000 for very wide ranges).
- Return shape of fetchVenueStats/fetchProductStats unchanged (VenueTotals/ProductTotals), so owner-load and UI untouched.
- Live-DB migration version (timestamp) differs from repo file name; accepted per supabase/migrations/README.md.
- database.types.ts edited by hand (file is in the repo's compact format).

## Out-of-scope work needed
- Minor from review: grouping by name_snapshot splits renamed products and merges same-named ones (not part of FU-7).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: RPC plus .range paging combined, rather than only one of them, for robustness.

## Notes for the next worker
- Live test seeds via service role directly into daily_product_stats/daily_venue_stats; venues named "test-f176 <sfx>", users test-f176-*@example.invalid; all removed in afterAll; live DB checked afterwards: 0 leftovers.
- Flaky in full run: tests/unit/AS-032-login-throttle.test.ts (passes alone).
