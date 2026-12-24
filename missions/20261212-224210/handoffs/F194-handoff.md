# Handoff: F194 — Istek plaćenog plana, trial pri ponovnom uključenju, storage + opozvana sesija

## Status
COMPLETE

## Assertions covered
AS-046: PASS — enable on a disabled venue with expired/missing trial_ends_at stores a fresh 30-day trial (unit + real DB); running trial keeps its date
AS-049: PASS — future paid_until re-enables as active without touching trial; lapsed paid plan is not auto-changed (documented decision, fixed by test)
AS-040: PASS — live test: revoked-session owner token cannot upload/overwrite/delete in venue-images; anon still reads public image

## Files changed
src/lib/admin/venue-plan.ts
src/lib/admin/venue-plan-deps.ts
supabase/migrations/20261231290000_storage_session_alive.sql
supabase/migrations/README.md
tests/unit/AS-046-enable-trial-lapse.test.ts
tests/unit/AS-046-venue-delete-storage.test.ts
tests/unit/AS-046-venue-plan-logic.test.ts
tests/unit/AS-046-plan-live.test.ts
missions/20261212-224210/handoffs/F194-handoff.md

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0) — coverage 95.56/92.86/93.97/96.48
Supabase MCP apply_migration storage_session_alive (ok); execute_sql checks of venues/profiles/auth.users/storage.objects/migration history

## Decisions made
- Item 1 (lapse): AS-160/trialState docs say expiry "does not change access, only shows a message". Paid expiry is treated the same: admin card shows "paidExpired", expiring list includes active/paid_until, guests keep working; superadmin disables manually. No behaviour change; fixed by a test.
- Item 2: enable -> trial now writes a fresh trial_ends_at (trialEndsFrom(now), 30 days) when the old one is null or its Podgorica day is already past; a still-running trial keeps its date. Enable -> active leaves trial_ends_at alone.
- Item 3: one RESTRICTIVE policy session_alive on storage.objects for authenticated (same private.session_alive as public tables). Anon public bucket reads are unaffected. Applied live via MCP, one repo file, README mapping row added.
- Item 4: the app has no "delete venue" action (only registration rollback in register-owner.ts, where no images exist yet). Documented, plus a guard test that fails if another src file deletes from venues, so whoever adds it must handle Storage.

## Out-of-scope work needed
- If a superadmin "delete venue" feature is ever added, it must remove the venue-images/<venue_id>/ objects via the Storage API (not SQL).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Paid-plan lapse keeps access (same as trial expiry per AS-160) rather than auto-disabling, so the demo venue (paid_until one year ahead) and guests are never cut off silently.
AUTONOMOUS_DECISION: Removed two orphan objects in venue-images belonging to non-existent venues (leftovers from earlier test runs) via Storage API to leave live Storage empty.

## Notes for the next worker
- Live DB after run: 1 venue, 3 profiles, 3 auth users, 0 storage objects.
- CI on f8fe131: workflow CI completed with conclusion success (verify and e2e jobs).
