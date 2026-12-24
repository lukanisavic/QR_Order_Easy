# Handoff: F126 — Atomski i pravedan throttle prijave/registracije

## Status
COMPLETE

## Assertions covered
AS-032: PASS — live tests on atomic hit function: pair/IP/account limits, window expiry, clear scope, 20 parallel attempts allow exactly limit, anon denied; login action tests (username+email share one counter).
AS-024: PASS — registration counts attempts only after valid form; concurrent per-IP test never exceeds limit; fail-closed kept.

## Files changed
supabase/migrations/20261231230000_auth_throttle_atomic.sql
supabase/migrations/README.md
src/lib/auth/login-throttle.ts
src/lib/auth/client-ip.ts
src/lib/supabase/database.types.ts
src/app/(auth)/prijava/actions.ts
src/app/(auth)/registracija/actions.ts
tests/unit/AS-032-login-throttle.test.ts
tests/unit/AS-030-login-action.test.ts
tests/unit/AS-024-register-action.test.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; coverage 95.7% stmts / 92.9% branches)
`npm run build` (0)
MCP apply_migration auth_throttle_atomic; MCP execute_sql (inspect/cleanup private.auth_attempts)

## Decisions made
- New `auth_throttle_hit` (check + insert in one transaction) under pg_advisory_xact_lock on ip and key locks (taken in sorted order, no deadlock). Blocked attempts are not recorded.
- Per-account counter blocks only IPs that already tried that account (pair>=1), so a clean victim IP is not locked; also applied to `auth_throttle_blocked` (used by contact form).
- Login now counts every attempt before the password check and clears the pair on success (previously only invalidCredentials counted after).
- Login key = resolved email (username -> email), so username and email are the same account.
- Registration validates the form first (validateRegister) and only then calls hit; key = normalized email.
- IPv6 grouped by /64, IPv4-mapped to IPv4; header priority x-vercel-forwarded-for, x-forwarded-for first entry, x-real-ip.
- Added index on created_at for stale-row cleanup.
- Deleted 19 stale `test-e2e-*` rows from live private.auth_attempts (earlier e2e leftovers); table now empty.

## Out-of-scope work needed
- Contact form (`src/lib/landing/contact.ts`) still uses separate isThrottled + recordAttempt (check-then-record race). Switch to hitThrottle and update its mocks in AS-013/AS-015 tests.
- e2e registration tests leave rows in private.auth_attempts (ip ::1); a teardown cleanup would help.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Account-wide counter semantics (block only IPs with prior attempts on that key) chosen to satisfy "account counter must not block a clean IP"; residual: an attacker using one attempt per fresh IP is limited only by per-IP counters.

## Notes for the next worker
Live tests use scope `test-<sfx>-*` and clean up via clearAttempts. CI status checked after push (see run-log).
