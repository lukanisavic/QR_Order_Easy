# Handoff: F180 — contact_messages test cleanup

## Status
COMPLETE

## Assertions covered
AS-016: PASS — live test (9 tests) green; cleanup now fails loudly; live DB has 0 contact_messages and 0 `contact` throttle rows after run.

## Files changed
supabase/migrations/20261231190000_contact_messages_service_delete.sql
scripts/test-data-rules.mjs
scripts/report-stale-test-data.mjs
tests/helpers/live-global-setup.ts
tests/unit/AS-016-contact-live.test.ts
tests/unit/AS-165-test-data-rules.test.ts
missions/20261212-224210/handoffs/F180-handoff.md

## Commands run
MCP apply_migration contact_messages_service_delete (ok, one history entry)
MCP execute_sql grants check, row listing (counts: 36 test rows = 32 by email pattern test-f081-*@example.invalid + 4 phone-only with name "test-f081 ..."; 0 other rows), then DELETE of exactly those 36 + 4 throttle rows (scope contact, ip test-f081-*) (ok)
`npx tsc --noEmit` (0)
`npx eslint` on changed files (0)
`npx vitest run` AS-016 live, AS-165 rules, AS-013/014 logic (0, 40 tests pass)
Full suite NOT run locally (another worker active); CI verify runs it.

## Decisions made
- New migration file only; F081 migration untouched. Live history version is a timestamp assigned by MCP (20261223...), file name keeps repo ordering convention.
- anon/authenticated still only have no grants (authenticated: SELECT only), verified via information_schema.
- Added isTestContactMessage rule so phone-only test rows (email null, name "test-f081 ...") are also covered by teardown/report; real rows never match.
- afterAll collects delete errors and throws; also clears throttle rows for the phone key (previously leaked).
- Teardown logs delete errors to console.error rather than throwing (it is a safety net by design, F163).

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: throttle test rows deleted via DML (execute_sql) under the user's approval for test-data deletion; no DDL via execute_sql.

## Notes for the next worker
Throttle table is private.auth_attempts. Did not touch landing UI files used by F083.
