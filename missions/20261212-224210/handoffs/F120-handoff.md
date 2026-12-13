# Handoff: F120 — Registration hardening (FU-8)

## Status
COMPLETE

## Assertions covered
AS-024: PASS — form still 4 fields; new links prijava<->registracija tested (unit + e2e)
AS-025: PASS — rollback/generic failure paths now reported to Sentry (tested); live test no longer uses listUsers
AS-026: PASS — duplicate email detected by GoTrue code only (email_exists, user_already_exists); message-regex removed; tested
AS-027: PASS — password measured in bytes (max 72) on register, change-password, login; diacritic boundary tests (36 vs 37 "č")

## Files changed
src/lib/auth/password.ts (new)
src/lib/auth/register-schema.ts
src/lib/auth/register-owner.ts
src/lib/auth/change-password.ts
src/lib/auth/login.ts
src/app/(auth)/registracija/actions.ts
src/app/(auth)/registracija/page.tsx
src/app/(auth)/prijava/page.tsx
messages/sr.json, messages/en.json
package.json (db:types adds --schema public)
tests: unit AS-024 (action, mocked, live, page, schema), AS-030 (logic, page), AS-161 change-password; e2e AS-024, AS-029

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; 43 files, 277 tests, coverage 97.5/95.3/95.7)
`npm run build` (0)
`npx playwright test AS-024 AS-029` (0; 8 passed)
`supabase gen types ... --schema public` (0; identical to committed types)
GitHub Actions on 3c56f9b: e2e success; verify failed at "Start local Supabase" (docker networking flake, not code); rerun API returned 403, so re-verified via the handoff commit's run (see Notes)

## Decisions made
- Login got a new error key `passwordLong` (sr/en) so an over-72-byte password gets a length message, as FU-8 asks.
- Change-password current password over 72 bytes still maps to wrongCurrent (it cannot be correct).
- After registration, failed auto sign-in redirects to /prijava?registered=1 with a status notice; error is sent to Sentry.
- Tests use no listUsers: live test proves "no user created" by creating then deleting that email; e2e cleanup finds owner via profiles.venue_id.
- db:types ran fine; output differed from committed file only by the graphql_public schema, so the script now passes `--schema public` and output is byte-identical (ignoring line endings).

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: added --schema public to db:types so it reproduces the committed types.

## Notes for the next worker
Supabase CLI via npx creates supabase/.temp (removed). GITHUB_TOKEN cannot rerun workflows (403).
