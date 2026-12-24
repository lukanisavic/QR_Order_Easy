# Handoff: F188 — CI: install-deps pouzdan

## Status
PARTIAL

## Assertions covered
AS-020: PASS — local node test proves apt update runs before install and its failure does not fail the job; CI green-run evidence pending (see Blockers).

## Files changed
scripts/ci-playwright-install.sh
scripts/ci-playwright-install.test.mjs
missions/20261212-224210/handoffs/F188-handoff.md

## Commands run
`node --test scripts/ci-playwright-install.test.mjs` (0)
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)
curl GitHub public REST API actions/runs (0)

## Decisions made
- Public runs API shows the 8 most recent CI runs (since F185 timeout loop) all success, so the earlier failures were hung/stale apt; added best-effort `sudo apt-get update` (3m timeout, Acquire::Retries=3, failure non-fatal) inside the existing script before install/deps. PW_APT_UPDATE env overrides/disables for tests.
- Kept browser cache, no test removed.

## Out-of-scope work needed
None.

## Blockers
BLOCKER: two consecutive green CI runs on the new commit not yet observed by this worker.
TRIED: pushed commit; CI runs take longer than the worker should poll.
NEEDED: orchestrator checks the two next CI runs on main via curl https://api.github.com/repos/lukanisavic/QR_Order_Easy/actions/runs.
SUGGESTED FOLLOWUP: Verify the CI runs for the F188 commit and the next push are both success; if apt update step is the cause of failure, make it non-blocking or drop it.

## Autonomous decisions
AUTONOMOUS_DECISION: apt update placed in the script (single place for both jobs) and made non-fatal.

## Notes for the next worker
Ignore supabase/.temp/.
