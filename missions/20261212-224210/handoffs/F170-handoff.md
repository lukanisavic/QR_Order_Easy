# Handoff: F170 — Testovi: istekla proba ne gasi lokal (M7 scr. FU-2)

## Status
COMPLETE

## Assertions covered
AS-160: PASS — live tests: expired trial (-5 days) keeps get_guest_menu, submit_order, create_service_request and staff RLS read/update working; e2e extended with guest page and /osoblje after setTrial(-5).

## Files changed
tests/unit/AS-160-expired-trial-keeps-working-live.test.ts
tests/e2e/AS-158-AS-159-AS-160-guest-panel-trial-banner.spec.ts
missions/20261212-224210/handoffs/F170-handoff.md

## Commands run
`npx vitest run tests/unit/AS-160-expired-trial-keeps-working-live.test.ts` (0, 7 passed)
`npx playwright test tests/e2e/AS-158-AS-159-AS-160-guest-panel-trial-banner.spec.ts` (0, desktop-chromium + pixel-7 passed)
`npx tsc --noEmit` (0)
`npx eslint <changed files>` (0)
`npm test` (0 exit of pipe; 1514 passed, 1 failed in unrelated flaky AS-138-F167-owner-actions-live; AS-155-venue-settings-ui also listed; both rerun alone: 18 passed)
MCP execute_sql: rolled-back mutation proof; venue/user leftover query.

## Decisions made
- Mutation proof (rolled-back transaction via Supabase MCP, nothing persisted): redefined submit_order with `trial_ends_at < now()` check inside a DO block; for an expired-trial venue it returned `venue_disabled`, which the new test (expects ok:true) would reject. Verified afterwards the live function has no trial_ends_at reference and no test-f170 venue remained.
- Cron guard is a migration-text scan (cron.job is not readable through PostgREST): fails if any cron.schedule(...) block mentions venues, trial_ends_at, paid_until or status='disabled'.
- Staff order update goes accepted then preparing (DB rejects pending->preparing).
- No new e2e spec file: the extended spec is already in REQUIRED_SPECS (check-e2e-projects.mjs and its test), so no change there.

## Out-of-scope work needed
- Flaky under full-suite load: tests/unit/AS-138-F167-owner-actions-live.test.ts and AS-155-venue-settings-ui.test.tsx (pass alone).
- Leftover older test venues in live DB (22 rows `test*`, from 2026-12-13..21, none from F170) are not cleaned by this work.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: cron guard implemented as migration scan rather than live cron.job query (no access via PostgREST; the spec called it optional).

## Notes for the next worker
Tools used: Supabase MCP execute_sql only (read/rolled-back). Live data created by this work was removed by test afterAll; query showed no test-f170 venues.
