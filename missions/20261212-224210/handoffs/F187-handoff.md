# Handoff: F187 — Preostali test podaci + test- prefiks

## Status
COMPLETE

## Assertions covered
AS-161: PASS — live DB verified via Supabase MCP: 1 venue (Caffe Bar Demo), 3 auth users, 3 profiles; no test leftovers; also after full suite.
AS-165: PASS — rules extended (f0NN-...@example.invalid users, "F0NN X suffix" venues, owner-based), unit test proves demo accounts / Caffe Bar Demo / real users excluded.

## Files changed
scripts/test-data-rules.mjs
tests/unit/AS-165-test-data-rules.test.ts
tests/unit/AS-057-orders-schema.test.ts
tests/unit/AS-058-menu-schema.test.ts
tests/unit/AS-062-schema.test.ts
tests/unit/AS-081-rls-policies.test.ts
missions/20261212-224210/handoffs/F187-handoff.md
missions/20261212-224210/run-log.md

## Commands run
Supabase MCP execute_sql (count venues/users/profiles, before and after suite)
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- Live cleanup had already been done by the interrupted worker; only verified, not repeated.
- Source tests renamed venues to `test-f0NN ...` (already covered by /^test/ rule); existing afterAll cleanup retained.
- AS-030 tests use mocks, no real emails; nothing to change.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: did not delete again, DB already clean.

## Notes for the next worker
Ignore untracked supabase/.temp/. Used Supabase MCP execute_sql only.
