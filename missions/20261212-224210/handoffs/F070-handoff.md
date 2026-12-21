# Handoff: F070 — Prosječno vrijeme do posluženja

## Status
COMPLETE

## Assertions covered
AS-151: PASS — unit tests (weighted average, minutes with one decimal, section shows "5.5 min" / dash) and live test (owner sees 5 min for today/week/month; other venue sees null)
AS-152: PASS — unit test (rejected orders do not change the average) and live test (rejected order 14.10. excluded; best sellers already covered by F069 live test)

## Files changed
src/lib/stats/serve-time.ts
src/lib/stats/owner-load.ts
src/components/panel/owner-stats-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-151-AS-152-serve-time-ui.test.tsx
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-ui.test.tsx
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-live.test.ts
missions/20261212-224210/handoffs/F070-handoff.md

## Commands run
`npx vitest run` on 4 affected files (0, 24 passed)
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0: 200 files, 1456 tests; coverage stmts 95.32, branches 92.03, funcs 93.85, lines 96.12). A first full run had 2 unrelated flaky failures (AS-113-AS-060-device-orders-live, AS-155-venue-settings-ui test_AS_155_server_error_and_network_failure_show_error_toast); both passed on rerun of those files and in the final full run
Supabase MCP execute_sql: leftover check for test venues/users (0 / 0)

## Decisions made
- F067 already stores served_count and serve_seconds_sum per day (served_at - created_at, served only), so NO migration and no change to the stats trigger; existing rows needed no handling.
- Average is weighted: sum(serve_seconds_sum) / sum(served_count) across daily rows, shown for today / this week / this month, in minutes with one decimal ("5.5 min"); "—" when no served orders.
- Statistics only from daily tables; no raw orders read. Venue id from getVenueAccess on the server, RLS second line.
- Shown on the existing /panel/statistika page (already PageGuard-wrapped), so no new page, e2e spec or REQUIRED_SPECS change.
- Added an optional-looking-but-required field serveMinutes to OwnerStats; existing F069 UI test mocks updated.

## Out-of-scope work needed
- F071 owner home summary could reuse loadOwnerStats serveMinutes.
- No Playwright spec for the new block (covered by unit, UI and live tests); add if validators require.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: shown periods today/week/month (same as the counts) and one-decimal minutes, since the spec only says "prikaz u minutama".

## Notes for the next worker
Manual verification (3 steps, via live test): 1) serve order (300 s) and reject another for venue B; 2) loadOwnerStats as owner B returns serveMinutes 5/5/5; 3) owner of venue A gets null for venue B. Side effects: no DB, other tables or pages changed. Live DB check after run: 0 venues named Test F069/F070, 0 test users. No MCP DDL used.
