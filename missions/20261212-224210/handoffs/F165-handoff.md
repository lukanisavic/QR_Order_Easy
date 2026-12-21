# Handoff: F165 — Starost porudžbine i zvuk zahtjeva: testovi na pravom putu

## Status
COMPLETE

## Assertions covered
AS-124: PASS — real OrderBoard + ServiceRequestCard test with fake timers; removing `<TimeAgo>` from order-board.tsx makes it fail (checked).
AS-179: PASS — provider-level realtime test (waiter, pay_card, pay_cash -> play(kind), never "order"; new order -> play("order")); changing the provider to play("order") fails 3 tests (checked); fallback tone test and Sentry test.

## Files changed
src/lib/sound/engine.ts
tests/unit/AS-179-service-request-sound.test.ts
tests/unit/AS-179-provider-request-sound.test.tsx
tests/unit/AS-124-order-board-time-ago.test.tsx
missions/20261212-224210/handoffs/F165-handoff.md

## Commands run
`npx vitest run` on affected files (0)
`npm test` (0) — 172 files, 1286 tests; branches 91.28%, statements 94.83%, lines 95.61%
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
Mutation checks (removing TimeAgo; play("order") in provider) failed the new tests as intended, then restored.
Supabase MCP: not needed (no DB change); no live data created by this feature.

## Decisions made
- If poziv-konobara.wav fails to load, engine now builds an in-memory two-tone buffer (880 Hz then 1175 Hz) via `ctx.createBuffer`, and reports the error to Sentry. If the context has no createBuffer, it still falls back to the order buffer (never silence).
- The AS-124 test mocks `useStaffOrders` and renders the real OrderBoard and ServiceRequestCard, as the report asked.
- The old test "falls back to order sound" was replaced by the new-tone test plus a no-createBuffer test.

## Out-of-scope work needed
- Optional parts of FU-1 not done: device-clock correction (server time vs Date.now()) and finer age above 60 min ("1 h 45 min"). They change the `timeAgo` result shape and messages; a follow-up can do them.

## Blockers
none

## Autonomous decisions
AUTONOMOUS_DECISION: skipped the optional FU-1 items (clock skew, finer hours) to keep the change small; the "Done when" criterion is met.

## Notes for the next worker
Test live DB: no test venues/users created by this feature (unit tests only).
