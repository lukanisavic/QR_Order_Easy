# Handoff: F132 — Pretraga i lista lokala na serveru (paging, đ/dj, razmaci)

## Status
COMPLETE

## Assertions covered
AS-041: PASS — list read in 1000-row batches (no silent cap) and shown in pages of 24 with pager; unit tests for fetchAllVenues (2300 rows -> 3 batches), paginate, section paging.
AS-056: PASS — "durda" finds "Đurđa", "djurdja"/"đurđa" too; double spaces collapsed; unit + rendered-list tests.
AS-053: PASS — expiring list reads only candidate rows via DB filter (trial_ends_at <= end of day+7 Podgorica, paid_until <= +7); test for hour where UTC and Podgorica dates differ.
AS-044: PASS — trial ends at 23:59:59.999 Europe/Podgorica on day(approval)+30 (DST-safe); unit tests incl. 23:30Z and spring DST; e2e checks 23:59 local.

## Files changed
src/lib/admin/venues.ts
src/lib/admin/trial-expiring.ts
src/lib/admin/venue-decision.ts
src/components/admin/venues-section.tsx
src/components/admin/trial-expiring.tsx
src/app/admin/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-041-venues-logic.test.ts
tests/unit/AS-041-venues-section.test.tsx
tests/unit/AS-053-trial-expiring-section.test.tsx
tests/unit/AS-187-paid-until-card.test.tsx
tests/unit/AS-043-venue-decision-logic.test.ts
tests/unit/AS-050-create-venue.test.ts
tests/e2e/AS-043.spec.ts
tests/e2e/AS-050.spec.ts
missions/20261212-224210/handoffs/F132-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; 247 files, 1813 tests; coverage 95.76% stmts / 92.88% branches)
`npm run build` (0, 0 warnings)
`npx playwright test AS-041 AS-043 AS-050 AS-053 --project=desktop-chromium` (0, 4 passed)

## Decisions made
- No migration/unaccent: search stays on the server (server component) but filtering is done after a batched full read; normalization maps đ, dj, d to the same "d" and collapses whitespace. Chosen to avoid DB extension/migration risk; the 1000-row cap is gone.
- Trial end semantics changed from exact 30x24h to end of Podgorica day (+30 days from approval day); e2e bounds widened to (29, 31] days.
- Only the "others" list is paged (pending is always shown in full as it needs action).

## Out-of-scope work needed
- If venue count grows to tens of thousands, move search to a SQL function (unaccent) with LIMIT/OFFSET.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: JS-side normalized filter after batched fetch instead of SQL search, to avoid new DB extension; behaviour matches the assertion.

## Notes for the next worker
No Supabase MCP calls needed (no schema change). Live DB untouched; e2e created and removed its own test data.
