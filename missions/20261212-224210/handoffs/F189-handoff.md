# Handoff: F189 — ci-rls-mutation.sh ojačanje (F124 FU 5)

## Status
COMPLETE

## Assertions covered
AS-161: PASS — host guard test (non-local hosts refused) passes; script cannot run against non-local DB
AS-057: PASS — same guard keeps mutation proof on local stack only; RLS isolation tests untouched

## Files changed
scripts/ci-rls-mutation.sh
tests/unit/AS-161-ci-rls-mutation-host-guard.test.ts

## Commands run
`npx vitest run tests/unit/AS-161-ci-rls-mutation-host-guard.test.ts` (0) 5 tests
`bash -n scripts/ci-rls-mutation.sh` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0)

## Decisions made
- Host now parsed with `new URL().hostname` and must equal exactly 127.0.0.1 or localhost (substring match removed).
- Exit trap now fails loudly: restore failure, post-cleanup policy hash mismatch, or temp dir removal failure make the script exit non-zero even if all steps passed.
- Policies are already restored from a snapshot taken from the freshly-migrated local stack (i.e. from migrations), so no extra reset added.
- "unique profiles marker" and "idempotent user creation" do not apply: the script creates no users/profiles (tests handle fixtures); nothing to change.

## Out-of-scope work needed
- CI green status on push not verified by me (orchestrator to check Actions run for the commit; mutation step needs the CI local stack).

## Blockers
