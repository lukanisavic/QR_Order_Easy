# Handoff: F130 — Odjava vlasnika sa svih uređaja poslije admin promjene lozinke

## Status
COMPLETE

## Assertions covered
AS-040: PASS — unit tests check revokeSessions is called after setPassword and not when password/role fails; e2e opens an owner session before reset and verifies refresh token and access token are rejected after; old-password login check now waits for the POST and matches the exact invalidCredentials text.

## Files changed
supabase/migrations/20261213170000_revoke_user_sessions.sql
src/lib/admin/reset-owner-password.ts
src/app/admin/lokali/[id]/lozinka/actions.ts
tests/unit/AS-040-reset-owner-password.test.ts
tests/unit/AS-040-reset-owner-password-action.test.ts
tests/e2e/AS-040.spec.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) coverage 95.5% statements
`npx playwright test tests/e2e/AS-040.spec.ts` (0) 2 passed
Supabase MCP apply_migration revoke_user_sessions (ok)

## Decisions made
- supabase-js admin.signOut needs the target user's JWT, which the admin does not have. Used a SECURITY DEFINER function (search_path '', service_role only) deleting auth.sessions rows; refresh tokens cascade.
- If revoke fails after password was set, the action returns generic error (admin can retry).

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: session revoke via SQL function instead of the admin API, since the API requires the user's own JWT.

## Notes for the next worker
Docker not available locally; e2e ran against the live Supabase project. Migration applied to live via MCP.
