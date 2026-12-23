# Handoff: F088 — E2E: registracija, odobrenje, isključivanje

## Status
COMPLETE

## Assertions covered
AS-043: PASS — owner registers through the form, waits on /na-cekanju, superadmin approves, owner reaches /panel (desktop-chromium and pixel-7, 3 runs each)
AS-047: PASS — disabled venue: guest with a filled cart gets "Poručivanje trenutno nije dostupno" on submit, no order is created; fresh open shows guest-disabled and no menu
AS-092: PASS — owner deactivates Sto 1 QR in the panel; guest sees "QR kod nije aktivan" with no menu or submit; Sto 2 of the same venue still works

## Files changed
tests/e2e/AS-043-AS-047-AS-092-admin-guest-flow.spec.ts
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
missions/20261212-224210/handoffs/F088-handoff.md
missions/20261212-224210/handoffs/evidence/F088-*.png

## Commands run
`npx playwright test AS-043-AS-047 --project=desktop-chromium --project=pixel-7` x3 (0; 4 passed each time)
`npx tsc --noEmit` (0)
`npx eslint` on the new spec (0)
`npm test` (0; vitest run --coverage, 239 files, 1732 tests passed, nothing flaky)
Supabase MCP `execute_sql`: leftover query (0 venues, 0 users, 0 profiles from this run)

## Decisions made
- File name contains "guest" so playwright.config GUEST_SPECS runs it on pixel-7 too; added to REQUIRED_SPECS (min 2, both projects) and to the unit test's REQUIRED list.
- Registration really goes through the /registracija form. Registration code sends no email (account created with a confirmed email; Resend is only used by the contact form), and the e2e web server already blanks RESEND_API_KEY.
- Temporary superadmin made with Fixture.user (test-e2e-f154-sup088-<sfx>@example.invalid, matched by test-data-rules); the real superadmin and the demo venue are never used.
- Registered venue and user are found by username afterwards and added to the Fixture lists. A strictCleanup wrapper re-queries venues, profiles and auth users after cleanup and throws if anything is left.
- Orchestrator note (AS-048): the same original table token is resolved before disabling, during it (message, no menu) and after re-enabling (same venue name and table, menu visible).
- Failure/side-effect coverage: invalid registration (short password) shows the error and creates nothing; unapproved owner cannot enter /panel; a second pending venue stays pending; a non-superadmin owner is sent away from /admin; a disabled venue's owner is sent to /iskljucen; no orders are created; no fixed sleeps.
- Rows in private.auth_attempts (registration throttle) cannot be reached from tests; the DB purges them after 1 day.

## Out-of-scope work needed
- Fixture.cleanup in tests/helpers/guest-e2e.ts ignores delete errors (not loud). I did not change it because it is shared; this spec wraps it.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: Kept the whole flow in a single test (state carries across steps) plus one separate failure test, to stay under the 3 min budget (~20 s per project).

## Notes for the next worker
- Manual scenario (done locally via Playwright against dev server): 1) register at /registracija, 2) approve as superadmin at /admin, then disable and re-enable, 3) deactivate Sto 1 QR in /panel/stolovi and open /m/<token>.
- Screenshots: missions/20261212-224210/handoffs/evidence/F088-venue-disabled-*.png and F088-qr-inactive-*.png.
- Supabase MCP used only for the post-run leftover query.
