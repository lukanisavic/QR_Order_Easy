# Handoff: F150 — Razlog odbijanja ne može biti samo praznina

## Status
COMPLETE

## Assertions covered
AS-130: PASS — live tests: tab, newline, NBSP, mixed, zero-width blanks rejected via RPC and direct UPDATE; valid reason passes and is trimmed
AS-139: PASS — live test: client INSERT with accepted_by_name/served_by_name is rejected by the trigger; existing test shows names are set by the DB on accept/serve

## Files changed
supabase/migrations/20261219100000_reject_reason_whitespace.sql
tests/unit/AS-131-AS-061-AS-130-order-status-live.test.ts
missions/20261212-224210/handoffs/F150-handoff.md

## Commands run
Supabase MCP apply_migration reject_reason_whitespace (success); list_migrations (verified)
`npx vitest run tests/unit/AS-131-AS-061-AS-130-order-status-live.test.ts` (0) 10 passed
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) 130 files, 869 tests passed
GitHub API: CI workflow run for a4e65ad completed with conclusion success (verify and e2e jobs are in that run; I did not list jobs separately).

## Decisions made
- Used create or replace for the trigger function and set_order_status; the regex is inlined (no private helper) because the invoker role may lack USAGE on schema private.
- Whitespace set: [[:space:]], NBSP, U+1680, U+2000-200D, U+2028/2029, U+202F, U+205F, U+2060, U+3000, U+FEFF; trimmed only at the ends.
- INSERT by an authenticated user now fails when accepted_by_name/served_by_name is non-null.

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: zero-width characters count as blank, because they are invisible (spec says "no visible character").

## Notes for the next worker
Live DB records the migration under version 20261219191118 (file is 20261219100000), same convention as earlier migrations.
