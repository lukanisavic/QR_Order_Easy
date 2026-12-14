# Handoff: F144 — Revert migration renames (CI-safe order)

## Status
COMPLETE

## Assertions covered
AS-066: PASS — Two vitest tests confirm base tables sort before dependents and rpc before validation; full suite exit code 0.

## Files changed
supabase/migrations/20261213082053_rls_venue_status.sql → supabase/migrations/20261213130000_rls_venue_status.sql
supabase/migrations/20261213083406_profiles_update_venue_check.sql → supabase/migrations/20261213140000_profiles_update_venue_check.sql
supabase/migrations/20261213104248_profiles_select_venue_live.sql → supabase/migrations/20261213150000_profiles_select_venue_live.sql
supabase/migrations/20261213105548_auth_throttle.sql → supabase/migrations/20261213160000_auth_throttle.sql
supabase/migrations/20261213160014_revoke_user_sessions.sql → supabase/migrations/20261213170000_revoke_user_sessions.sql
supabase/migrations/20261213173153_storage_venue_images.sql → supabase/migrations/20261213180000_storage_venue_images.sql
supabase/migrations/20261213175942_storage_venue_images_live.sql → supabase/migrations/20261213190000_storage_venue_images_live.sql
supabase/migrations/20261213220238_table_delete_guard.sql → supabase/migrations/20261213200000_table_delete_guard.sql
supabase/migrations/README.md (new)
tests/unit/AS-066-migration-order.test.ts (new)

## Commands run
`npx vitest run tests/unit/AS-066-migration-order.test.ts` (0) — 2 tests pass
`npx vitest run tests/unit/AS-092-qr-deactivate.test.tsx` (0) — 9 tests pass (pre-existing; no fix needed)
`npm run test` (0) — full suite, coverage 93.97% statements / 90.45% branches / 94.89% lines
`npm run lint` (0)
`npm run typecheck` (0)
`git commit` (0) — commit 7a0b89d

## Decisions made
- The 8 staged git-mv renames were already correct (previous worker staged them). Verified by listing migration directory; all files sort in the correct logical order.
- supabase/.temp/ was explicitly excluded from the commit per the spec instruction.
- missions/plan.md and run-log.md had unstaged modifications from the previous partial worker run; they were left unstaged to avoid committing orchestrator-state changes from the worker.
- AS-092 unit test (which the spec flagged as a known failure in F143) was run and passed without any fix needed — it was already green.

## Out-of-scope work needed
- Docker / local Supabase `db reset` was not run (Docker not available in this environment); the spec explicitly notes this is acceptable if Docker is not available.
- CI GitHub Actions verification: spec requires observing both verify and e2e jobs pass on HEAD. This is an orchestrator task; the worker has committed clean code and all local tests pass.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Left missions/plan.md and run-log.md unstaged — they were modified by a prior partial worker run and staging them from a worker would be an out-of-scope orchestrator-state change.

## Notes for the next worker
- Migration file order is now stable: 20261213090000 (venues_profiles) through 20261213200000 (table_delete_guard), then 20261213230927 (table_token_immutable), then 20261214071119 (reorder_categories_rpc), then 20261214081452 (reorder_categories_validation).
- The live Supabase schema_migrations table still records the old timestamps for the renamed files; this is known and accepted.
- supabase/migrations/README.md documents this invariant for future contributors.
