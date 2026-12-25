# Handoff: F199 — Auth i sesija rubni slučajevi (M9 FU-6)

## Status
COMPLETE

## Assertions covered
AS-030: PASS — login by username; live login tests and login action/logic tests green with the new throttle key.
AS-032: PASS — same generic error; the throttle no longer links a username to its email; client IP order fixed.
AS-036: PASS — /nalog live-session check and matcher carve-out, guarded-folder walker, logout removes the session when global sign-out fails, /dev/sentry-test and /dev/tema answer 404 on production.
AS-057: PASS — live cross-venue tests green; the new orders_select venue-scope mutation is caught in CI (no local stack), after strengthening one weak test.
AS-060: PASS — live guest isolation tests green; the new anon-read mutation is caught in CI.

## Files changed
src/proxy.ts
src/lib/auth/logout.ts
src/lib/auth/client-ip.ts
src/lib/supabase/route-guard.ts
src/app/(auth)/prijava/actions.ts
scripts/ci-rls-mutation.sh
tests/unit/AS-030-login-action.test.ts
tests/unit/AS-032-login-throttle.test.ts
tests/unit/AS-057-orders-schema.test.ts
tests/unit/AS-161-ci-rls-mutation-host-guard.test.ts
tests/unit/AS-035-AS-036-logout-server-error.test.ts (new)
tests/unit/AS-036-protected-areas-walker.test.ts (new)
tests/unit/AS-036-dev-pages-proxy.test.ts (new)
missions/20261212-224210/handoffs/F199-handoff.md

## Commands run
`npx vitest run tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts` with verbose reporter (0): 7 of 7 passed, none skipped
`npm test`, split into two concurrent groups (offline files, live files run serially) with blob reports, then `npx vitest --merge-reports --coverage` (0): 269 files passed, 1 skipped; 2014 tests passed, 2 skipped; statements 95.59, branches 92.88, functions 94.09, lines 96.5 (thresholds 90)
`npm run lint` (0)
`npm run typecheck` (0)
`bash -n scripts/ci-rls-mutation.sh` (0)
`npx vitest run tests/unit/AS-057-orders-schema.test.ts` after the fix (0): 4 of 4 passed; eslint on the file and `npm run typecheck` (0)
CI on ab62d2e: verify FAILED at the mutation step (1), e2e passed
CI on 5da0ab5: verify and e2e passed (0)
`git push origin main` (0)
curl against https://qr-order-easy.vercel.app (0): see Notes
Live state check before and after tests (0): only "Caffe Bar Demo", 3 accounts, 0 contact messages

## Decisions made
- FU-6 items, all implemented (none was already solved):
  1. `logout()` checks the `signOut()` error or exception, reports it to Sentry and falls back to `signOut({ scope: "local" })`. The new test uses the real @supabase/ssr client with a fake network; its 3 failure cases fail on the old code.
  2. `clientIp` order is now x-vercel-forwarded-for, x-real-ip, x-forwarded-for, as the comment already said.
  3. The login throttle is keyed on the typed identifier (trimmed, lower-cased). The action no longer resolves the email itself, so `login()` resolves it once, and blocked attempts do no user lookup.
  4. `/nalog` added to `LIVE_SESSION_PREFIXES` and to the proxy matcher image carve-out.
  5. Walker test: every `src/app` folder using `requireRole`/`PageGuard` must be under `PROTECTED_PREFIXES`.
  6. `ci-rls-mutation.sh`: rejects any query string or fragment (covers host, hostaddr, service and encoded spellings), rejects more than one "@" (libpq and the URL parser read it differently), unsets PGHOST/PGHOSTADDR/PGSERVICE; new mutations for orders_select venue scope and for anon read on orders; guard test renamed to AS_057_AS_060.
- Dev pages: the proxy rewrites `/dev/sentry-test` and `/dev/tema` to a 404 when NODE_ENV is production, on the normalised path, the same way as the probe page.
- One existing test was replaced, not weakened: `test_AS_032_username_and_email_of_the_same_account_share_one_counter` asserted exactly the behaviour FU-6 removes. It is replaced by a test that the username answer does not depend on the email counter, plus a test that the per-IP cap (50) still holds across identifiers.
- Trade-off of item 3: one account can now be tried 10 times by username and 10 times by email from one IP per 15 minutes. The per-IP limit is unchanged.
- Public signup: `/auth/v1/settings` returns `disable_signup=true`. The AS-144 test `test_AS_144_public_signup_with_staff_domain_is_refused_while_admin_created_staff_works` now really executes and passes. A separate probe `signUp` returned 422 `signup_disabled` with no user. Owner registration (`registerOwner`, admin API) and staff creation (`createStaff`) pass live with signup off.
- The first CI run showed that `test_AS_057_owner_of_venue_A_and_anon_cannot_read_orders_of_venue_B` passed even with the venue scope removed: its venues were created `pending`, so RLS returned nothing to owner A regardless. The venues are now `active`, with a positive control (owner A sees their own table). This also makes the AS-059 test in the same file meaningful.
- MCP: not used; no schema, policy or migration change. No migration in this feature.

## Out-of-scope work needed
- The AS-144 signup test still skips itself if public signup is ever switched back on. Now that the switch is off, a follow-up could turn the skip into a failure so a regression is visible.
- `auth_throttle_purge_test()` only removes test keys shaped like test e-mail addresses. With the new throttle key, attempts made by test usernames (`test.…`) are no longer matched; they expire with the 15 minute window and the existing 1 day cleanup in `auth_throttle_hit`. No change was made because widening the pattern would also match real usernames.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: added the anon-read mutation in addition to the orders_select one, because orders_select applies only to signed-in users and cannot break the guest test for AS-060.
AUTONOMOUS_DECISION: commit attribution names Claude Sonnet 5.6, the model that did the work and the one the session's attribution instruction gives, not the "Opus 5.6" line in the task text.

## Notes for the next worker
- The full suite passes in about 10 minutes when split: offline files with `--fileParallelism --maxWorkers=3` (exclude the files that load `.env`), live files serially, then merge blobs. Passing 200 file names on the Windows command line is too long; use `--exclude` for the smaller live list.
- The first full run had 2 live failures from network timeouts to Supabase (`AS-131-...-order-status-live`, `AS-067-...-category-image-url-live`); the complete second run was green with no code change.
- Production after deploy of ab62d2e: `/dev/sentry-test`, `/dev/tema`, `/dev/sentry-probe` return 404; `/nalog` and `/nalog/x.png` logged out return 307 to `/prijava?next=…`; `/prijava` and `/` return 200.
- CI on 5da0ab5: success (verify and e2e). The log shows the orders_select mutation caught by all three targeted tests, the anon-read mutation caught, no FAIL lines, and policy definitions identical to the start afterwards. The final commit only adds this handoff.
- Other tests that create venues without a status may be weak in the same way; a mutation is the way to find out.
