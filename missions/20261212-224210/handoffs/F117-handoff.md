# Handoff: F117 — Jednak trošak neuspjele prijave (FU-5)

## Status
COMPLETE

## Assertions covered
AS-032: PASS — unknown user, wrong password and good login each call signIn exactly once; identical failure result; 429 -> tooManyAttempts, network/5xx/thrown -> generic.

## Files changed
src/lib/auth/login.ts
src/lib/auth/login-throttle.ts
src/app/(auth)/prijava/actions.ts
messages/sr.json
messages/en.json
tests/helpers/retry.ts
tests/unit/retry-helper.test.ts
tests/unit/AS-032-login-throttle.test.ts
tests/unit/AS-030-login-logic.test.ts
tests/unit/AS-030-login-action.test.ts
tests/unit/AS-030-login-form.test.tsx
tests/unit/AS-030-login-live.test.ts
live suites with retryNet on setup helpers: AS-029-rls-venue-status, AS-029-venue-access-server, AS-034-roles-live, AS-057-orders-schema, AS-058-menu-schema, AS-058-rls-isolation-gaps, AS-060-rls-isolation, AS-062-schema, AS-081-rls-policies

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0)
Supabase MCP search_docs (auth rate limits)

## Decisions made
- Unknown username now resolves to fixed DUMMY_LOGIN_EMAIL and still calls signInWithPassword (same bcrypt work, one call).
- 429 / over_request_rate_limit -> new error `tooManyAttempts` ("Previše pokušaja, pokušajte kasnije" / EN equivalent), per orchestrator note; thrown errors, status 0 and 5xx -> `generic`.
- Rate-limit research (Supabase docs, auth/rate-limits): hosted Auth documents limits only for email sends, OTP, verify, token refresh, MFA and anonymous sign-ins; there is no documented limit for password sign-in. So I added a simple in-memory per-identifier throttle (10 failed attempts / 15 min, case-insensitive) in the login server action; returns tooManyAttempts without calling login. Only invalidCredentials counts as a failure; success clears the counter.
- Retry helper `retryNet` (tests/helpers/retry.ts) retries only on network-style errors (thrown or in `.error`), applied to setup/seed helpers (mkVenue/mkUser/seed/etc.) in all live suites, not to assertions.

## Out-of-scope work needed
- The in-memory throttle is per server instance (serverless instances do not share it) and has no IP dimension. A durable per-IP/identifier limit (e.g. DB table or Upstash) would be a follow-up if stronger protection is wanted.
- Some inline admin calls in live tests' test bodies (not setup helpers) are not wrapped.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: chose in-memory throttle thresholds (10/15min) since the spec gave none.

## Notes for the next worker
Supabase docs: https://supabase.com/docs/guides/auth/rate-limits
