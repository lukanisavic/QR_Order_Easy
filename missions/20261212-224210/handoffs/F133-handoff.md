# Handoff: F133 — Ojačavanje M3 testova i opoziv tokena

## Status
COMPLETE

## Assertions covered
AS-048: PASS — e2e: every read asserts error null; after re-enable /panel fetched with redirects off gives 200 + data-area="panel" + real h1 visible; second case: future paid_until gives "Aktivan (plaćen)", owner and staff work again
AS-037: PASS — e2e: HTTP status asserted, positive controls (owner sees all 7 panel page markers, superadmin sees /admin and /admin/lokali/novi markers)
AS-038: PASS — staff, disabled and pending owners checked on all 7 panel paths with status + per-page marker
AS-046: PASS — state machine against real Postgres (AS-046-plan-live.test.ts); unit fake uses a test-owned transition table; action mock asserts .in("status", [...]); summer-time boundary test
AS-169: PASS — prerender script reads bodies, scans dev output for errors, probes 127.0.0.1 and ::1, SIGINT/SIGTERM cleanup; helper unit tests
AS-040: PASS — old access token rejected at the data layer (live test), proxy uses getUser for /panel,/osoblje,/admin, own error "sessionsNotRevoked", call order asserted

## Files changed
src/lib/admin/venue-plan.ts
src/lib/admin/venue-plan-deps.ts
src/app/admin/lokali/[id]/actions.ts
src/components/admin/venue-plan-actions.tsx
src/lib/admin/reset-owner-password.ts
src/app/admin/lokali/[id]/lozinka/actions.ts
src/lib/supabase/route-guard.ts
src/lib/supabase/session.ts
messages/sr.json
messages/en.json
supabase/migrations/20261231240000_revoked_session_rls.sql
supabase/migrations/README.md
scripts/check-prerender-warnings.mjs
scripts/prerender-checks.mjs
scripts/prerender-checks.d.mts
tests/e2e/AS-037.spec.ts
tests/e2e/AS-048.spec.ts
tests/unit/AS-046-plan-live.test.ts
tests/unit/AS-049-plan-state-machine.test.ts
tests/unit/AS-049-plan-action.test.ts
tests/unit/AS-040-reset-owner-password.test.ts
tests/unit/AS-040-reset-owner-password-action.test.ts
tests/unit/AS-036-proxy.test.ts
tests/unit/AS-036.test.ts
tests/unit/AS-169-prerender-checks.test.ts

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0) — 249 files, 1832 tests, coverage 95.78/92.93/94.07/96.53
`npx playwright test AS-037 AS-048 AS-040 AS-046 --project=desktop-chromium` (0) — 5 passed
`CHECK_SKIP_BUILD=1 node scripts/check-prerender-warnings.mjs` (0)
Supabase MCP: list policies/tables (execute_sql), apply_migration revoked_session_rls
CI on 44e2b0c: workflow CI completed with conclusion success (both jobs)

## Decisions made
- Data-layer revocation: RESTRICTIVE policy "session_alive" on all 11 public tables for role authenticated; requires the token's session_id to exist in auth.sessions (private.session_alive, SECURITY DEFINER, initplan-wrapped). Chosen over only documenting the 1h window.
- Proxy additionally calls getUser() for /admin, /panel, /osoblje (fail closed).
- Superadmin check now runs before any validation in changeVenuePlan (so forbidden beats invalidDate/invalidInput).
- Extracted makePlanDeps so the real-DB test runs the exact UPDATE ... .in("status", from) used by the server action.
- Paid dialog closes on notChangeable/other errors (toast shows the error).
- Revoke failure after password change returns "sessionsNotRevoked" (own message, Sentry-reported).

## Out-of-scope work needed
- Storage (storage.objects) policies are not covered by the session_alive policy; a revoked token could still upload to venue image buckets until JWT expiry (<=1h).
- Re-enable to trial keeps an old trial_ends_at; "active" never lapses after paid_until (product gaps from the M3 review, untouched).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Used restrictive RLS policies (one migration) instead of editing every existing policy; semantically equivalent AND, smaller and reversible.

## Notes for the next worker
- Migration applied live via MCP apply_migration and kept as one repo file; README table updated.
- Live DB verified clean afterwards (1 venue, 3 profiles, 3 auth users).
- Dev-server logs show "Error: NEXT_REDIRECT" noise for wrong-role e2e requests; the prerender script only visits routes of the user's own role so it is not affected.
