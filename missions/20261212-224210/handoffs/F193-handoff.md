# Handoff: F193 — Kontakt forma na atomskom throttle-u + e2e čišćenje throttle redova

## Status
COMPLETE

## Assertions covered
AS-013: PASS — contact form now uses one atomic hit call; parallel 10 submits over the limit store exactly maxPair rows, the rest get tooManyAttempts.
AS-015: PASS — email tests' fake admin updated to auth_throttle_hit; stored message still succeeds regardless of notify result.
AS-032: PASS — contact uses a single auth_throttle_hit rpc (no separate check/record); live test for the purge function (removes test-keyed rows, anon denied).

## Files changed
src/lib/landing/contact.ts
src/lib/supabase/database.types.ts
supabase/migrations/20261231280000_auth_throttle_purge_test.sql
supabase/migrations/README.md
playwright.config.ts
tests/helpers/e2e-global-teardown.ts
tests/unit/AS-013-AS-014-contact-logic.test.ts
tests/unit/AS-015-contact-email.test.ts
tests/unit/AS-032-login-throttle.test.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0)
MCP apply_migration auth_throttle_purge_test; MCP execute_sql (check private.auth_attempts empty)

## Decisions made
- submitContact calls hitThrottle once (blocked attempts are not recorded, same user-facing message/limits).
- e2e cleanup via Playwright globalTeardown calling new service_role-only function auth_throttle_purge_test (deletes rows with key ~ '^test[-.]'). Needed a migration because private schema is not reachable through PostgREST and the keys of login attempts are not known to the teardown. Real accounts (demo.*, superadmin) are not matched.
- Teardown silently skips without DB env (local without key).

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Added a purge function migration (single live entry, applied via MCP) instead of per-spec cleanup, since ~40 e2e specs log in and each would need its own cleanup.

## Notes for the next worker
Live private.auth_attempts was empty before and after; no test rows added by this worker's runs beyond cleaned ones.

CI: run on 0958344 concluded success (verify and e2e).
