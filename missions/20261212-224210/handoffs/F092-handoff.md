# Handoff: F092 — Gost vidi porudžbine iz posljednja 4 sata

## Status
COMPLETE

## Assertions covered
AS-171: PASS — živi testovi: 3h59 i 5 min prikazane; 4h01 i 5h skrivene; sortirano najnovije prvo.

## Files changed
tests/unit/AS-171-device-orders-4h-window-live.test.ts
missions/20261212-224210/handoffs/F092-handoff.md

## Commands run
`npx vitest run tests/unit/AS-171-device-orders-4h-window-live.test.ts` (0)
`npx eslint tests/unit/AS-171*` (0)
`npx tsc --noEmit` (0)
`npm test` (see commit/CI)

## Decisions made
- Reviewed get_device_orders (migration 20261217120000): filter `created_at > now() - interval '4 hours'` is correct; no migration needed, no logic duplicated.
- Seeded old created_at with service key (exempt from F050 trigger).
- Failure/negative test: over-4h orders hidden. Manual: 1) submit order as guest, 2) open "Moje porudžbine" — visible, 3) age order >4h in DB — disappears on next poll.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
Supabase MCP not needed (no schema change).
