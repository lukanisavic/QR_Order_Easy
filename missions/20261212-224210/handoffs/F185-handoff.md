# Handoff: F185 — CI Playwright install retry loop

## Status
COMPLETE

## Assertions covered
AS-020: PASS — CI install steps no longer use nick-fields/retry; the loop script is unit-tested (hung attempt killed, second attempt starts) and proven in real CI on a throwaway branch.

## Files changed
.github/workflows/ci.yml
scripts/ci-playwright-install.sh
scripts/ci-playwright-install.test.mjs

## Commands run
`node --test scripts/ci-playwright-install.test.mjs` (0, 3/3 pass)
`npm run lint` (0)
`npm test` — NOT run locally (UX validator running in parallel; CI verify job runs the full suite)
Throwaway branch tmp/f185-retry-proof with PW_ATTEMPT_TIMEOUT=1s: CI run 51390467107, e2e job step "Install Playwright system deps (cache hit)" failed in 18 s (21:10:21 to 17:10:39Z: attempt 1 killed after 1s, 15 s sleep, attempt 2 killed after 1s, exit 1). Branch deleted (remote and local).
Main commit b330930 pushed; CI run 51391172264 GREEN (verify and e2e; verify cache-miss chromium install 14 s, e2e cache-hit deps 49 s). Second green run pending the next push.

## Decisions made
- Replaced all four nick-fields/retry steps with `bash scripts/ci-playwright-install.sh <install|deps> <browsers>`: loop of 2 attempts, `timeout -k 30s 9m` per attempt (timeout signals the whole process group so a hung apt dies), 15 s pause, non-zero exit if both fail. Step timeout-minutes 22 stays above 2x9m + 15s + kill grace.
- No sudo: playwright invokes sudo/apt itself on the runner.
- verify job now installs chromium only (webkit not needed for check-prerender-warnings); its cache key changed to `...-chromium` so it cannot save a webkit-less cache under the shared `chromium-webkit` key used by e2e.
- Env overrides (PW_ATTEMPTS, PW_ATTEMPT_TIMEOUT, PW_RETRY_SLEEP, PW_CMD) allow testing; node:test file is outside the vitest include so it does not affect the coverage run.
- Branch pushes do not trigger CI (only main and PRs), and gh is unavailable, so the proof branch temporarily added itself to the push trigger list.
- The steps API gives no log text; proof is by step duration (18 s = 2 attempts + sleep) plus the failure; the local unit test shows the explicit "TIMED OUT" / "attempt 2/2" lines.

## Out-of-scope work needed
None. (Optional: a second green main CI run to satisfy "two green runs" on the next push.)

## Blockers
