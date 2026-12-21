# Handoff: F069 — Statistika vlasnika

## Status
COMPLETE

## Assertions covered
AS-149: PASS — live test (counts today/week/month from daily rows), UI test, Playwright flow
AS-150: PASS — live test top products per period (today, 7d, month, prev month), unit test limit 10, Playwright
AS-152: PASS — live test: rejected order (5 x Alfa) not in best sellers and not in serve_seconds_sum / served_count; unit test avg divides by served only; Playwright shows rejected item absent
AS-153: PASS — live test: weekly/monthly chart includes 12 buckets with September and early-October data (older than 7 days) and prev-month best sellers

## Files changed
src/lib/stats/owner-stats.ts
src/lib/stats/owner-load.ts
src/components/panel/owner-stats-section.tsx
src/app/panel/statistika/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-live.test.ts
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-ui.test.tsx
tests/e2e/AS-149-AS-150-AS-153-owner-stats.spec.ts
tests/unit/AS-034-area-pages.test.tsx
missions/20261212-224210/handoffs/evidence/F069-owner-stats-desktop-chromium.png
missions/20261212-224210/handoffs/F069-handoff.md

## Commands run
`npx vitest run` on the three new/affected test files (0, 36 passed)
`npx playwright test tests/e2e/AS-149-AS-150-AS-153-owner-stats.spec.ts --project=desktop-chromium` (0)
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0: 199 files, 1451 tests passed; coverage All files stmts 95.31, branches 92, funcs 93.83, lines 96.11). An earlier run had 2 unrelated live-network timeouts (AS-032-login-throttle, AS-129-AS-130-accept-reject-live) which passed on rerun and in the final full run
Supabase MCP execute_sql: leftover check (0 test venues, 0 test users)

## Decisions made
- Statistics read only from daily_venue_stats/daily_product_stats via fetchVenueStats/fetchProductStats (F067); no raw orders. Venue id comes from getVenueAccess on the server, RLS is second line.
- Page is wrapped in PageGuard (AS-037 page-guard test passes); Server component with searchParams links (no client JS, no mutations, so no Server Actions needed).
- Best-seller periods follow FUNKCIONALNE-ODLUKE #13: today, last 7 days (default), this month, last month. This also gives the picker F103 needs; F103 can extend it.
- "Orders" count = finished orders (served + rejected) per F067 definition; counts are by finish day in Europe/Podgorica.
- Chart: simple CSS bars (12 weeks or 12 months, no gaps) instead of recharts, to avoid a new dependency; draft scope mentioned recharts but the clarified spec does not require it.
- AS-034-area-pages test got one extra vi.mock line for the new section (same pattern as other sections).
- Page param made optional (`= {}`) so the existing AS-034 test calling Page() without args still typechecks.
- Average serve time is not displayed (F070); AS-152 is guaranteed by F067 data (avg uses served only) and verified in tests.
- Empty state: message + link button to /panel/porudzbine.

## Out-of-scope work needed
- F070: show average serve time (use VenueTotals.avgServeSeconds from aggregateVenueStats).
- F071: owner home summary can reuse loadOwnerStats counts.
- F103: period picker already exists in basic form (period query param); extend/restyle if needed.
- Optional: replace CSS bars with recharts if the owner wants richer charts.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: CSS bar chart instead of recharts (no new dependency, same information).
AUTONOMOUS_DECISION: Used the 4 periods from FUNKCIONALNE-ODLUKE #13 for best sellers.

## Notes for the next worker
Manual verification (3 steps, done via Playwright on local dev server): 1) owner serves one order and rejects another; 2) open /panel/statistika: today/week/month all show 2, best list shows the served product only; 3) click Mjesečno: URL has chart=month and last bar has 2 orders. Screenshot: missions/20261212-224210/handoffs/evidence/F069-owner-stats-desktop-chromium.png.
Side-effect check: live test confirms other venue's owner and staff see zero rows for this venue; no tables/migrations changed (no DB changes in this feature, no MCP DDL).

Live DB check after run: 0 venues named F069, 0 users test-f069*.
