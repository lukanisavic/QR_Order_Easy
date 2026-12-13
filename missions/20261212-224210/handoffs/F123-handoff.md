# Handoff: F123 — Rollback greške, ograničenje registracije, dijeljeni throttle prijave

## Status
COMPLETE

## Assertions covered
AS-024: PASS — rollback reports returned { error } (venue delete, deleteUser) to Sentry; registration throttled per IP/email (action + live tests); e2e AS-024 green locally
AS-025: PASS — 23505 maps to usernameTaken only for constraint profiles_username_key; other 23505 -> generic + Sentry (mock test)
AS-032: PASS — throttle moved to Postgres (per identifier+IP, wider per-IP, widest per-identifier); live tests incl. no eviction, other IP not locked, anon cannot call; misleading bcrypt comment corrected

## Files changed
supabase/migrations/20261213160000_auth_throttle.sql
src/lib/auth/login-throttle.ts
src/lib/auth/client-ip.ts
src/lib/auth/register-owner.ts
src/lib/auth/register-schema.ts
src/lib/auth/login.ts
src/app/(auth)/prijava/actions.ts
src/app/(auth)/registracija/actions.ts
messages/sr.json
messages/en.json
tests/unit/AS-032-login-throttle.test.ts
tests/unit/AS-030-login-action.test.ts
tests/unit/AS-024-register-action.test.ts
tests/unit/AS-024-register-owner-mocked.test.ts

## Commands run
`mcp__supabase__apply_migration auth_throttle` (ok, applied to live)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) 43 files / 293 tests, coverage 97.6% stmts
`npm run build` (0)
`npx playwright test AS-024 AS-029 AS-034 AS-039 --project=desktop-chromium` (0)

## Decisions made
- Store: private.auth_attempts (not exposed via API) + public security-definer RPCs (blocked/record/clear), EXECUTE only for service_role; RLS enabled, all table grants revoked. Old rows pruned (2% of writes, > 1 day).
- Login limits (15 min): 10 per identifier+IP, 50 per IP, 100 per identifier (blocks distributed attack, known username not lockable from one IP). Success clears the pair counter.
- Registration limits (1 h), counted on every attempt: 5 per email+IP, 20 per IP, 10 per email. IP limit set generously so e2e/CI runs do not trip it.
- Login fails open if the store is down (Sentry); registration fails closed (generic + Sentry), since it is the abuse vector.
- Client IP: first x-forwarded-for entry, then x-real-ip, else "unknown".
- Verified live schema via Supabase MCP (apply_migration, execute_sql cleanup of test rows).

## Out-of-scope work needed
- config.toml `sign_in_sign_ups = 100000` left unchanged (no GoTrue signup path is used).
- Timing difference between known/unknown username on login remains (documented in the comment).
- Pre-existing dev warning "/na-cekanju Date.now() while prerendering" seen in e2e server log (not from this feature).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: limit values above and fail-open/closed split chosen by me; spec only asked for per identifier+IP with wider per-IP limit.

## Notes for the next worker
- Live throttle test (AS-032-login-throttle.test.ts) writes rows with test- prefix and clears them in afterAll.
- scripts/ci-rls-mutation.sh unaffected (no table policies added; table has RLS on with no policies and no grants).
