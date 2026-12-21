# Handoff: F066 — Preostali dani probe i upozorenje

## Status
COMPLETE

## Assertions covered
AS-158: PASS — baner u panelu prikazuje preostale dane probe (unit + live e2e desktop i pixel-7)
AS-159: PASS — upozorenje (role=alert) kad je preostalo <= 7 dana; granice 7/8 testirane
AS-160: PASS — istekla proba prikazuje samo poruku; status ostaje trial, pristup "allowed", nema upisa u bazu

## Files changed
src/lib/panel/trial-days.ts
src/components/panel/trial-banner.tsx
src/app/panel/layout-content.tsx
messages/sr.json
messages/en.json
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/unit/AS-162-panel-language.test.tsx
tests/unit/AS-158-AS-159-AS-160-trial-days-logic.test.ts
tests/unit/AS-158-AS-159-AS-160-trial-banner.test.tsx
tests/e2e/AS-158-AS-159-AS-160-guest-panel-trial-banner.spec.ts

## Commands run
`npx vitest run tests/unit/AS-158 tests/unit/AS-162 tests/unit/AS-087-AS-172` (0)
`npx playwright test tests/e2e/AS-158` (0; desktop-chromium + pixel-7)
`npm run lint` / `npx eslint src tests scripts` (0)
`npm run typecheck` (0)
`npm test` (full, coverage): 1419/1420 passed; one unrelated flaky test AS-155-venue-settings-ui "server_error_and_network_failure" failed under load, passes 3/3 when rerun alone (and 13/13 on stashed tree). Coverage table was not printed because of that failure.

## Decisions made
- Banner lives in panel layout (all /panel pages), server component, reads only the current venue (eq id = access.venueId).
- Day counting reuses podgoricaDate (Europe/Podgorica = same rules as Belgrade) from admin/trial-expiring; calendar-day difference, tested around local midnight and both DST changes. Expiry day = 0 days left ("last day"), still warning.
- Warning threshold reuses EXPIRING_DAYS (7), consistent with the admin list.
- Banner is shown only for status trial and access "allowed"; nothing for active/pending/disabled.
- E2E file named with "guest" so it runs in both Playwright projects (as F065 did); registered in REQUIRED_SPECS and its unit test.
- AS-162 test mocks TrialBanner (async server component cannot render in the client-side test).
- No Supabase MCP calls needed (no schema change).

## Out-of-scope work needed
None. (AS-155 UI test has an occasional load-dependent flake: error toast gets "Nemate dozvolu" instead of generic message.)

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: banner shown in the whole panel layout rather than only on /panel home, so owners see it on every page.

## Notes for the next worker
Manual check (3 steps, done via the e2e): log in as owner of a trial venue -> see "preostalo je N dana"; set trial_ends_at to +3 days -> amber warning; set to past -> "Proba je istekla...", panel still works and status stays trial.
Live test data uses Fixture (test-e2e-f154 prefix) and is cleaned in finally.
