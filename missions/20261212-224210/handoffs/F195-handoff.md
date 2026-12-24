# Handoff: F195 — Sigurno čišćenje test podataka + uži throttle purge (M9 FU-1, FU-2)

## Status
COMPLETE

## Assertions covered
AS-161: PASS — owner password change code untouched; the existing AS-161 unit tests passed in the full `npm test`, and CI (verify + e2e) is green. F195 adds no new AS-161 behaviour.
AS-165: PASS — full suite 261 files, 1950 passed, 2 skipped; coverage statements 95.56, branches 92.86, functions 93.97, lines 96.49. New tests in AS-165-cleanup-script and AS-165-test-data-rules.
AS-032: PASS — login throttle tests pass; purge scope and opt-in tests added. The live purge-effect test is skipped against production by design and runs in CI (local stack).

## Files changed
scripts/cleanup-core.mjs (new)
scripts/cleanup-stale-test-data.mjs
scripts/report-stale-test-data.mjs
scripts/test-data-rules.mjs
src/lib/supabase/database.types.ts
supabase/migrations/20261231300000_test_data_safety.sql (new; left by the interrupted worker, reviewed, kept unchanged)
supabase/migrations/README.md
tests/helpers/e2e-global-teardown.ts
tests/helpers/live-global-setup.ts
tests/helpers/live-purge.ts (new)
tests/unit/AS-032-login-throttle.test.ts
tests/unit/AS-165-cleanup-script.test.ts (new)
tests/unit/AS-165-test-data-rules.test.ts

## Commands run
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`node scripts/report-stale-test-data.mjs 0` (0) — 0 venues, 0 name-only venues, 0 users, 0 messages
`node scripts/cleanup-stale-test-data.mjs` dry run, no --delete (0) — 0 items
MCP execute_sql: history check before apply, rolled-back live check, final state check
MCP apply_migration test_data_safety (success, once; live version 20261224202644)
git push of 2af7d9a; GitHub REST API: CI run 51663751752 completed, success

## Decisions made
- Tagless selection needs at least one owner and every owner a test address. Any real or unknown owner blocks selection in every mode, tagged mode included.
- `--delete` needs exactly one of a tag (`--tag=xyz` or `TEST_RUN_TAG`, exactly 3 chars) or `--venues=<uuid,...>`. Hosted projects also need `--confirm=<project-ref>`. Default maximum 50 items (venues + users + messages), override `--max=N`. Unknown arguments are refused.
- `--venues` refuses the whole run if any id is missing, is the demo, or has a non-test owner. It deletes only test accounts belonging to those venues.
- Venues are deleted through the `cleanup_delete_venue` RPC (one transaction, refuses the demo, service_role only). If it fails, that venue's accounts are kept. The vitest global teardown uses the same RPC and the same reads.
- Reads of users, profiles, venues and messages are paginated and any error aborts before deleting.
- The purge also covers test staff addresses (`@staff.qr-order-easy.invalid`), limited to 1 day.
- The e2e teardown and the live purge test call the purge only on a local URL or with `E2E_ALLOW_LIVE_PURGE=1`.
- Two existing data-rules tests asserted name-only deletion without a tag, which FU-1 removes. They were replaced with stricter ones.
- Live check (DO block ending in an exception, so nothing persisted): the RPC left 0 rows for a venue with an order, demo refused, `test.ana@gmail.com` key survived the purge, anon and authenticated cannot execute the RPC.

## Out-of-scope work needed
- Venue cleanup (old and new) does not remove the venue's images from Storage bucket `venue-images`.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: the report script lists venues that only look like test venues by name in a separate section (never auto-deleted), so ownerless leftovers stay visible.
AUTONOMOUS_DECISION: `database.types.ts` got the `cleanup_delete_venue` entry by hand, not by regeneration.

## Notes for the next worker
- Ownerless leftover test venues are no longer removed by tagless rules; pass their ids with `--venues`.
- Local e2e runs against production no longer purge throttle rows; they age out of the 15-60 min windows.
- Final live state: only "Caffe Bar Demo", 3 auth users, 0 contact messages, 1 auth_attempts row (the same count as before this work).
- `npm test` takes about 13 minutes here.
