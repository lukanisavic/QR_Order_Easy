# Handoff: F156 — Stabilni UI testovi sa toast porukama (CI)

## Status
COMPLETE

## Assertions covered
AS-070: PASS — forbidden/network toast test now waits for the button to be enabled before the second click; 10/10 repeated runs green
AS-082: PASS — AS-082/083 tables-ui toast test fixed the same way; 10/10 green
AS-083: PASS — test_AS_083_failure_server_count_error_shown_at_field_and_generic_as_toast fixed; 10/10 green
AS-092: PASS — test_AS_092_failure_action_error_and_network_show_toast fixed; fails with slowed transition before fix, passes after

## Files changed
tests/unit/AS-092-qr-deactivate.test.tsx
tests/unit/AS-082-tables-ui.test.tsx
tests/unit/AS-070-products-manager.test.tsx
tests/unit/AS-072-products-quick-ui.test.tsx
tests/unit/AS-068-gallery-component.test.tsx
missions/20261212-224210/handoffs/F156-handoff.md

## Commands run
Temporary 150 ms delay inside the setActive transition in tables-manager.tsx (reverted, not committed) + unfixed AS-092 test: FAILED (toast.error called once) — cause proven (1)
Same slowed transition + fixed AS-092/AS-082 tests: 22/22 pass (0)
10x repeat of 5 changed files (49 tests each): all green (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 130 files, 860 tests passed

## Decisions made
- Root cause: the first toast fires inside the transition callback while useTransition is still pending, so the button is still disabled and the second fireEvent.click is dropped. Fix: await toBeEnabled() before the second click; no timeouts/retries/skips, assertions unchanged.
- Audited all tests/unit toast files; same pattern fixed in AS-070, AS-072, AS-068 as well (AS-067-image already had it). AS-043/AS-046 use separate renders/cleanup, no issue.
- No app code changed.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
No MCP used. supabase/.temp left uncommitted.
