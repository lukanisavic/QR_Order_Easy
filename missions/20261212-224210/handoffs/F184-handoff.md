# Handoff: F184 — CI retry timeout + landing specs in REQUIRED_SPECS + test-sender email guard

## Status
COMPLETE

## Assertions covered
AS-020: PASS — landing specs (incl. AS-020.spec.ts, min 3 tests) are now required on desktop-chromium by scripts/check-e2e-projects.mjs; unit test fails when any is missing or skipped; e2e job "Dokaz da su testovi gosta..." step passed in CI on 783ed0f.
AS-015: PASS — sendContactEmail does not send for test-data senders (returns skipped_test_data, no Sentry); real-looking senders still emailed; 3 new unit tests.

## Files changed
.github/workflows/ci.yml
scripts/check-e2e-projects.mjs
src/lib/email/contact.ts
tests/unit/AS-015-contact-email.test.ts
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
missions/20261212-224210/handoffs/F184-handoff.md

## Commands run
`npx vitest run` on the two affected files (0; 27 passed)
Same files with src/script fix stashed (1; 3 new tests fail, proof they fail without the fix)
`npm test` (vitest run --coverage, full suite, foreground) (0; 237 files, 1710 tests, lines 95.85%)
`npm run lint` (0)
`npm run typecheck` (0)
git push + CI polling on sha 783ed0f: e2e job success incl. check-e2e-projects step with new REQUIRED_SPECS; verify job FAILED at "Install Playwright system deps (cache hit)" (see Blockers/Notes)
No MCP tools used (no DB changes).

## Decisions made
- Landing specs only run on desktop-chromium (pixel-7 testMatch is guest-only), so REQUIRED_SPECS entries can be `{min, projects}`; plain numbers keep meaning "both projects". Putting landing specs on pixel-7 would have made CI fail.
- Min test counts equal the number of test() calls per file (looped tests only add more).
- Step `timeout-minutes` set to 22 (> 2 x 10) on all four retry steps (verify and e2e, cache miss and hit); per-attempt timeout left at 10.
- Guard imports isTestContactMessage from scripts/test-data-rules.mjs (allowJs, same rule as teardown) and runs before the config check, so it holds in any environment.

## Out-of-scope work needed
None required.

## Blockers
Not blocking, but: CI run 51375894108 verify job failed at step "Install Playwright system deps (cache hit)" after exactly 10:00 minutes (16:05:10 to 16:15:10), even though the step timeout is now 22 and nick-fields/retry source says a timed-out attempt is retried. The e2e job passed the same step. Looks like a transient apt hang; the log is not readable without auth, so the cause of no second attempt is unconfirmed. Re-run on 8689dd0 (handoff commit) was fully green: verify and e2e success, check-e2e-projects step passed with the new REQUIRED_SPECS, install step took 33 s. The earlier hang looks transient.
SUGGESTED FOLLOWUP: if the verify job hangs at that install step again, add `retry_on: any` explicitly and `retry_wait_seconds`, and consider `sudo apt-get update` as on_retry_command; inspect the job log with an authorised session to see whether attempt 2 ever started.

## Autonomous decisions
AUTONOMOUS_DECISION: landing specs required on desktop-chromium only (not pixel-7) because pixel-7 does not run them.

## Notes for the next worker
Full suite passed first time; no flaky files. supabase/.temp left untracked untouched. No background processes left running.
