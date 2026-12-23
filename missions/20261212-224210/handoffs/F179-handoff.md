# Handoff: F179 — CI Playwright install cache + timeout/retry

## Status
COMPLETE

## Assertions covered
AS-020: PASS — two consecutive green CI runs (4cf3b09 cache miss, 53281d4 cache hit); e2e projects (desktop-chromium, pixel-7, desktop-safari, iphone) all still run and check-e2e-projects passed.

## Files changed
.github/workflows/ci.yml
missions/20261212-224210/handoffs/F179-handoff.md

## Commands run
`npm run lint` (0)
`node --test scripts` (0; includes workflow/e2e config tests)
`git push` x3 (0)
CI run 51290340090 (sha 4cf3b09): success
CI run 51292072057 (sha 53281d4): success
`npm test` not re-run in full: workflow-only change; verify job in CI ran it green.

## Decisions made
- Cache ~/.cache/ms-playwright via actions/cache@v6 (latest v6.1.0, https://github.com/actions/cache/releases/tag/v6.1.0), key = OS + exact @playwright/test version (1.66.0, read from package-lock.json) + browsers.
- Cache miss: full `playwright install --with-deps chromium webkit`; hit: only `playwright install-deps chromium webkit`. Both via nick-fields/retry@v4 (latest v4.0.0, https://github.com/nick-fields/retry/releases/tag/v4.0.0) with 10 min timeout per attempt, 2 attempts, plus step timeout-minutes 10. Applied to both verify and e2e jobs (same step existed in both).
- Container alternative not chosen; cache approach per orchestrator's primary decision.
- First attempt read version via require('@playwright/test/package.json') which failed (exports); switched to package-lock.json.

## Durations (install step)
- Run 1 (miss): e2e 34 s, verify 32 s; Playwright tests ~5m38s
- Run 2 (hit): cache restore 4 s, install-deps e2e 23 s, verify 26 s; Playwright tests ~4m24s
- Previously these steps hung to the 30-min timeout.

## Out-of-scope work needed
None. Note: install-deps on hit is still an apt download (~25 s) and could in theory hang; it is now bounded by timeout+retry.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Added an empty commit to trigger the second CI run for cache-hit proof.

## Notes for the next worker
- Run 4cf3b09's first predecessor (cd031b1) failed only because of the version-detection step; fixed in 4cf3b09.
- No background processes left running.
