# Handoff: F190 — registerOwner orphan cleanup + regenerated DB types

## Status
COMPLETE

## Assertions covered
AS-024: PASS — new mocked tests (orphan cleaned + retry; no orphan; rpc error / failed cleanup; still taken) in AS-024-register-owner-mocked.test.ts
AS-035: PASS — no regression; full suite green (1778 passed; one live file AS-187 failed once in the full run and passed alone, transient)

## Files changed
supabase/migrations/20261231220000_orphan_owner_auth_user.sql
supabase/migrations/README.md
src/lib/auth/register-owner.ts
src/lib/supabase/database.types.ts
tests/unit/AS-024-register-owner-mocked.test.ts
missions/20261212-224210/handoffs/F190-handoff.md

## Commands run
Supabase MCP apply_migration orphan_owner_auth_user (ok, one history entry 20261224092224)
Supabase MCP execute_sql rolled-back DO block (found orphan=t, staff address null, unknown null, anon exec=f, service_role exec=t)
Supabase MCP generate_typescript_types (Functions block merged into database.types.ts)
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0 exit; 1778 passed, AS-187 live file failed once, passes alone)

## Decisions made
- New RPC orphan_owner_auth_user_id: non-staff-domain emails, no profile, older than 1 minute; service_role only. registerOwner calls it on email_exists/user_already_exists, deletes the orphan via rollbackAuthUser, retries createUser once; any failure yields emailTaken as before.
- Only the Functions block of database.types.ts was replaced by generated output (hand-formatted tables kept); tsc clean.
- Foreign rows in fixture venues (Sto 1 / Coca Cola): not investigated; live DB is already cleaned to the demo venue.

## Out-of-scope work needed
Investigate foreign rows in fixture venues (F124 item 8, first half) if they reappear.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Only merged the Functions section of generated types to keep repo formatting.

## Notes for the next worker
Used Supabase MCP (apply_migration, execute_sql, generate_typescript_types). CI result appended in final report.
