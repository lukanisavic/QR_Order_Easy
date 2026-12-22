# Handoff: F172 — Sitne M7 popravke i testovi (FU-4)

## Status
COMPLETE

## Assertions covered
AS-141: PASS — live test reads cron.job via new service_role-only RPC: `delete-old-orders`, `0 2 * * *`, active; anon/owner denied.
AS-144: PASS — constraint-name match removed (23505 now re-checks profiles by username); rollback retried 3x and orphan id reported; orphan auth user self-heals on next attempt (RPC `orphan_auth_user_id`, >1 min old, staff domain only); unit + live tests.
AS-146: PASS — setStaffPassword now calls `revoke_user_sessions` after updateUserById; unit test (call, failure -> generic, rejected request revokes nobody) and live test (old session getUser/refresh fail, other staff session still valid).
AS-151: PASS — live test with varied durations (60/600/120/1500 s over 3 days, rejected 9000 s excluded): today 1, week 4.3, month 9.5 (day-average would give 3.5 / 10.7).
AS-158: PASS — e2e regex accepts "preostao je 21 dan" and "preostalo je 20 dana"; unit test pins clock for singular 21 / few 22.
AS-159: PASS — last-day unit test pins clock and asserts the exact lastDay text plus warning state.
AS-184: PASS — tests assert every page is A4 (595.28 x 841.89) and inactive tables get no card and add no page.
AS-186: PASS — render test asserts all four picker links, hrefs, text and a single aria-current.
AS-187: PASS — markPaid rejects past dates (Podgorica day boundary tested), accepts today; test documents pending cards show no trial row (left as F104 did).

## Files changed
src/lib/auth/staff.ts
supabase/migrations/20261231120000_cron_jobs_probe.sql
supabase/migrations/20261231130000_orphan_auth_user.sql
tests/helpers/assert-ok.ts
tests/e2e/AS-158-AS-159-AS-160-guest-panel-trial-banner.spec.ts
tests/unit/AS-046-venue-plan-logic.test.ts
tests/unit/AS-051-admin-venue-stats-live.test.ts
tests/unit/AS-141-retention-live.test.ts
tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts
tests/unit/AS-143-staff-logic.test.ts
tests/unit/AS-145-AS-146-AS-147-AS-148-staff-manage-live.test.ts
tests/unit/AS-145-staff-manage-logic.test.ts
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-live.test.ts
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-ui.test.tsx
tests/unit/AS-149-AS-154-orders-received-live.test.ts
tests/unit/AS-155-venue-settings-ui.test.tsx
tests/unit/AS-158-AS-159-AS-160-trial-banner.test.tsx
tests/unit/AS-184-185-qr-pdf-logo.test.ts
tests/unit/AS-187-paid-until-card.test.tsx

## Commands run
`npm test` (0) — full vitest run with coverage: statements 95.36%, branches 92.44%, functions 93.53%, lines 96.1%
`npx tsc --noEmit` (0)
`npx eslint .` (0)
MCP `apply_migration` cron_jobs_probe (ok), `apply_migration` orphan_auth_user (ok), `list_migrations` (one history entry per file), `execute_sql` rolled-back DO block verifying orphan RPC (old orphan found, young not)
Temporary revert of src fixes (revoke call, orphan RPC, isActive filter, A4 size): 4 new tests failed, then restored.

## Decisions made
- Cron schedule check needs a DB-side view; CI uses local Supabase so Management API was not an option. Added `public.cron_job_schedules()` (service_role only, read-only).
- AS-146 revoke reuses existing `revoke_user_sessions` RPC (same as owner reset). Revoke failure returns `generic` (password already changed; retry is safe).
- AS-144: instead of matching the constraint name, on 23505 re-query profiles by username. Orphan prevention: 3 rollback attempts, Sentry report with orphan id, and self-heal through `orphan_auth_user_id` (only staff-domain emails, older than 1 minute so an in-progress add by another owner is never deleted).
- The "if (x.ok)" guards were `if (!x.ok) throw` already; replaced all with `assertOk()` (tests/helpers/assert-ok.ts) in AS-151/AS-149/AS-051 live tests.
- AS-158 e2e: regex fix chosen over clock pinning (server clock cannot be pinned from the browser test).
- (c) pending cards left without a trial line, test documents it.
- Flaky AS-155 UI test root cause: toast is called inside the transition before `pending` becomes false, so the next click hit a still-disabled button and was ignored. Test now waits until buttons are enabled (`settled()`); 3/3 passes alone. No timeouts were raised. F168 handoff file does not exist, so there was nothing to remove there.
- Live GoTrue already ends old sessions on admin password change in this version, so the live session test passes even without the explicit revoke; the explicit revoke is defence in depth and its unit test fails without it.
- No new guest e2e spec, so REQUIRED_SPECS is unchanged.

## Out-of-scope work needed
- `registerOwner` (src/lib/auth/register-owner.ts) has the same rollback pattern and could leave an orphan auth user; not part of FU-4.

## Blockers
None. CI (verify + e2e) green on f092d90. Live DB check after run: no leftovers from F172; 4 old test auth users from F012/F015/F031 (Dec 13-20) remain in auth.users, unrelated to this run.

## Autonomous decisions
AUTONOMOUS_DECISION: orphan self-heal via new RPC rather than only retry+report, because retry alone cannot guarantee no permanent name reservation.

## Notes for the next worker
- Migrations applied live via MCP: cron_jobs_probe (20261222121612) and orphan_auth_user; repo files are 20261231120000 and 20261231130000 (README says live/file versions may differ).
- supabase/.temp/ is untracked and not committed.
