# Handoff: F115 — Popunjavanje rupa u testovima izolacije (FU-3)

## Status
COMPLETE

## Assertions covered
AS-058: PASS — new live tests: owner A cannot move own category/table into B, cannot insert category/table into B, cannot change trial_ends_at/paid_until; each re-read through admin plus a positive control
AS-059: PASS — new live tests: staff A cannot read B's order_items/service_requests (positive control on own venue), cannot change own profiles.venue_id/username
AS-057: PASS — new live test: owner A cannot insert order/service_request/order_item into B; vacuous seed in AS-057 and AS-081 suites now asserts the insert succeeded; createUser retry on transient "fetch failed"
AS-062: PASS — anon denial now asserts error code 42501 (permission denied), not just empty result
AS-081: PASS — staff cannot change description/is_hidden/position/price (price re-read through admin, also in the old suite)

## Files changed
tests/unit/AS-058-rls-isolation-gaps.test.ts
tests/unit/AS-057-orders-schema.test.ts
tests/unit/AS-081-rls-policies.test.ts
supabase/migrations/20261213140000_profiles_update_venue_check.sql
.github/workflows/ci.yml
missions/20261212-224210/handoffs/F115-handoff.md

## Commands run
Supabase MCP apply_migration profiles_update_venue_check (ok)
`npx vitest run tests/unit/AS-058-rls-isolation-gaps.test.ts` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; 40 files / 243 tests, coverage 97.9/96.4/95.1/98.2; 2 consecutive clean full runs plus a final one, one earlier run hit a transient network "fetch failed" in createUser, now retried)
GitHub Actions status checked after push (see Notes)

## Decisions made
- profiles_update WITH CHECK now also requires venue_id unchanged (defence in depth beside profiles_guard), as recommended in FU-3.
- CI: pinned supabase/setup-cli to CLI 3.6.0 (latest GitHub release at 2026-12-10, also on npm) and passed github-token in both jobs (the v1 action.yml has a github-token input).
- AS-057 stability: vitest config already has fileParallelism false and 30 s timeouts; the one observed flake was a network error, not a timeout, so added a createUser retry.
- Did not mutate live policies to prove sensitivity (the permission classifier denied it); tests assert via admin re-read so they fail on any real change.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: CLI pin 3.6.0 chosen from GitHub releases API.

## Notes for the next worker
- Do not run two `npm test` at once: coverage directory lock makes the second fail with exit 1.
- AS-169 runs tsc/build inside tests, so any type error in tests breaks it.
