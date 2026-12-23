# Handoff: F124 — Sitna ojačanja M2 (FU-4)

## Status
PARTIAL

## Assertions covered
AS-035: PASS — no regression; full suite green (244 files / 1770 tests, coverage 95.97/92.93/94.49/96.75)
AS-161: PASS — no regression; full suite green
AS-057: PASS — no regression; full suite green (only the live-test hygiene / data parts were touched, no behaviour of these assertions changed)

## Files changed
scripts/test-data-rules.mjs
scripts/cleanup-stale-test-data.mjs
src/lib/auth/register-owner.ts
src/lib/auth/staff.ts
supabase/migrations/README.md
tests/unit/AS-024-register-owner-mocked.test.ts
tests/unit/AS-141-retention-live.test.ts
tests/unit/AS-165-test-data-rules.test.ts
missions/20261212-224210/handoffs/F124-cleanup-list.md
missions/20261212-224210/handoffs/F124-handoff.md

## Commands run
`node scripts/cleanup-stale-test-data.mjs --out=...F124-cleanup-list.md` (0) list only
`node scripts/cleanup-stale-test-data.mjs --delete` (0) 43 venues, 11 auth users deleted, 0 errors
`node scripts/report-stale-test-data.mjs 0` (0) after: 0 test venues / 0 test users / 0 contact messages
Supabase MCP execute_sql (read-only SELECTs): counts after cleanup, auth users/profiles, schema_migrations list
`npx vitest run` affected files (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (vitest run --coverage, full suite, foreground-equivalent) (0) 244 files, 1770 tests, no flaky reruns needed

## Decisions made
- Extended the rule with the exact pattern `^F0\d\d test [a-z0-9]+$` (+ unit test); with a run tag it still requires the suffix. Added a hard guard against the "Caffe Bar Demo" name in the cleanup script.
- Cleanup done by a repo script (service-role admin API, same deletion order as teardown; auth users via admin deleteUser, profiles cascade); not via ad-hoc SQL.
- Live after cleanup: venues 5 (incl. 1 "Caffe Bar Demo"), auth users 17, profiles 9. 7 remaining auth users without profile and non-test emails (created 13.-20. dec) do NOT match the rules; left untouched (could be real/early accounts).
- Migration history: live history was NOT edited (no migration repair, no DDL). Repo-side documented a live-entry -> repo-file mapping in supabase/migrations/README.md (orders_count_received 3 entries, venues_logo_url_check 2 entries, daily_stats 2 entries).
- registerOwner rollback now reuses createStaff's rollbackAuthUser (3 attempts, Sentry with orphanAuthUserId). Test added.
- AS-141 beforeAll: tables inserts are wrapped in retryNet and throw a descriptive error (FU-6).
- AS-092 failure-toast test already waits for the button to re-enable (verified in file), no change.

## Out-of-scope work needed
Not done (time/priority); each is independent:
1. registerOwner "next attempt cleans orphan" (needs a new migration, an `orphan_auth_user_id`-like RPC for non-staff emails, applied via MCP apply_migration) - only retry+Sentry done.
2. Live flaky-test root cause investigation (AS-024/058/068/120/028/030/034/032): vitest already has fileParallelism false and 60 s timeouts; full suite passed without flakes this run; no further change made.
3. Test sources still name venues "F008 test ..." (F008/F009/F010 tests): change names to `test-f0NN ...` and add finally/afterAll cleanup.
4. AS-030 staff domain: rule already covers `test.`/`test-` @staff domain; check AS-030 test emails use that prefix.
5. ci-rls-mutation.sh hardening (host exactly 127.0.0.1/localhost by URL parse, unique profiles marker, reset policies from migrations, idempotent user creation, loud cleanup failures), trial-lokal test extension.
6. Rejected owner route (/status-lokala or /odbijen), connection() for /nalog, /iskljucen, /na-cekanju + check-prerender-warnings.mjs, per-area translation bundles, NEXT_REDIRECT dev log noise.
7. Superadmin menu editor category image upload + gallery (F039).
8. Foreign rows in fixture venues (Sto 1 / Coca Cola) investigation; regenerate database.types.ts RPC types.
9. CI Playwright install issues (cache browsers, apt update before install-deps, container image, retry timeout behaviour) - needs run logs (auth).
10. Live migration history for F171 (2 entries) is documented only.

## Blockers
BLOCKER: Scope too large for one session; only priority items 1-4 (partial) and doc/test hygiene done.
TRIED: Executed priority order given by orchestrator: cleanup, migration reconciliation (doc), AS-141 fixture fix, registerOwner rollback retry.
NEEDED: Follow-up features for the Out-of-scope list above.
SUGGESTED FOLLOWUP: Create features from "Out-of-scope work needed" items 1, 3+4, 5, 6, 7, 8, 9 as separate small features (CI item 9 first because it keeps hanging CI; item 5 second). For item 1 add migration `orphan_auth_user_id` variant for owner emails via MCP apply_migration (one history entry) and call it from registerOwner on email_exists.

## Autonomous decisions
AUTONOMOUS_DECISION: Did not touch the 7 non-test auth users without profile (emails not matching test rules); deleting them is outside the rules.
AUTONOMOUS_DECISION: Documented migration history mismatch instead of editing live history (safer than repair semantics, no DB credentials for CLI).

## Notes for the next worker
Cleanup list (redacted, ids only/test emails) in missions/20261212-224210/handoffs/F124-cleanup-list.md. Re-run `node scripts/cleanup-stale-test-data.mjs` (list) / `--delete` anytime; same rules as teardown. MCP used: Supabase execute_sql (read-only).
