# Handoff: F113 — CI ponovo zelen sa pravom bazom (FU-1)

## Status
PARTIAL

## Assertions covered
AS-057: PASS — live suite no longer crashes at collection; passes locally with live DB and skips cleanly without secrets
AS-058: PASS — same
AS-059: PASS — same (AS-057 file)
AS-062: PASS — same
AS-081: PASS — same
AS-024: PASS — live suite fixed + new mocked registerOwner tests (happy path, email_exists, 23505 race, rollbacks, rollback failure); e2e guarded and cleanup in finally
AS-029: PASS — live suite fixed; e2e logout expectation now /prijava, cleanup in finally
AS-162: PASS — e2e guarded for missing secret

## Files changed
.github/workflows/ci.yml
scripts/ci-supabase-env.sh
supabase/config.toml
tests/setup.ts
tests/unit/AS-024-register-owner-mocked.test.ts
tests/unit/AS-024-register-owner-live.test.ts, AS-029-venue-access-server, AS-030-login-live, AS-034-roles-live, AS-057, AS-058, AS-060, AS-062, AS-081
tests/e2e/AS-024.spec.ts, AS-029.spec.ts, AS-034.spec.ts, AS-162.spec.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 227/227, 97.9% lines (with .env.local secrets)
`vitest run --coverage` in clean worktree without secrets (0) — 178 passed, 49 skipped, coverage 97.7% lines
Supabase MCP: not needed (no live schema change)
Docker is not running locally, so the local-stack CI steps and e2e could not be run locally; verification is via GitHub Actions only.

## Decisions made
- Live suites: clients now built with placeholder fallbacks so the describe body never throws; `skipIf(!have)` then skips cleanly.
- Under CI with CI_REAL_DB=1 (set in workflow), tests/setup.ts throws if URL/keys are missing, so live suites fail loudly instead of skipping.
- CI uses local Supabase (`supabase/setup-cli@v1`, `supabase start`, migrations auto-applied); scripts/ci-supabase-env.sh maps `supabase status -o env` to the three env vars (PUBLISHABLE_KEY/ANON_KEY and SECRET_KEY/SERVICE_ROLE_KEY fallbacks).
- config.toml: raised local auth rate limits (local only).
- e2e specs create their own data, so no superadmin seed was needed.

## Out-of-scope work needed
FU-2..FU-8 from M2-scrutiny.md (RLS status, isolation gaps, real gate tests, etc.) are covered by F114-F120.

## Blockers
BLOCKER: Green GitHub Actions run on the new HEAD not yet confirmed by this worker (see Notes if updated).
TRIED: Pushed and polled the public GitHub API (see Notes).
NEEDED: Orchestrator checks the CI run for the HEAD commit; if the workflow fails on `supabase start -x ...` flags or key names, adjust ci.yml / scripts/ci-supabase-env.sh.
SUGGESTED FOLLOWUP: Inspect the failing job log through the GitHub API, fix the workflow (service exclusion list in `supabase start -x`, setup-cli major tag, key variable names from `supabase status -o env`), push, and repeat until both jobs are green with live suites executing.

## Autonomous decisions
AUTONOMOUS_DECISION: Used `supabase/setup-cli@v1` with `version: latest` (latest release seen was v3.2.0 of the action; v1 tag floats to the newest v1.x, chosen as a known-existing tag).

## Notes for the next worker
Do not use `git stash` on missions/ in this repo.
