# Handoff: F129 — Plan state machine

## Status
COMPLETE

## Assertions covered
AS-049: PASS — mark-paid only from trial/active, past date rejected (Europe/Podgorica), button hidden on disabled cards
AS-046: PASS — disable only from trial/active; enable only from disabled; expired paid_until -> trial; stale-tab race leaves status untouched

## Files changed
src/lib/admin/venue-plan.ts
src/components/admin/venue-plan-actions.tsx
tests/unit/AS-049-plan-state-machine.test.ts
tests/unit/AS-046-venue-plan-logic.test.ts
tests/unit/AS-049-plan-action.test.ts
tests/unit/AS-046-venue-plan-actions.test.tsx
missions/20261212-224210/handoffs/F129-handoff.md

## Commands run
`npm test` (0 on rerun; one live-DB suite AS-030 hit a 30s hook timeout in the full run, passed alone)
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0)
`npx playwright test AS-046 AS-048` (0, 4 passed)

## Decisions made
- ALLOWED_FROM map per change is also the DB race-guard list (update ... in status), so stale tabs cannot downgrade.
- Tests use a stateful fake DB and assert the resulting status, not the patch object.
- Past paid_until returns existing invalidDate error; no new i18n keys.
- No migration/RLS change; MCP not needed.

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: expired paid_until on enable falls back to trial (not disabled), per scrutiny recommendation.

## Notes for the next worker
paid_until equal to today (Podgorica) counts as still paid.
