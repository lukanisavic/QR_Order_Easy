# Handoff: F095 — Najviše 20 komada jednog proizvoda

## Status
COMPLETE

## Assertions covered
AS-176: PASS — client cap 20 (unit test AS-176), "+" disabled at 20, server rejects 21 (live AS-108 in AS-120 suite passes).

## Files changed
src/lib/guest/cart.ts
src/components/guest/cart/guest-menu-cart.tsx
tests/unit/AS-102-AS-103-AS-104-AS-107-cart.test.tsx
tests/unit/AS-176-cart-quantity-limit.test.tsx
missions/20261212-224210/handoffs/F095-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npx vitest run tests/unit/AS-176 tests/unit/AS-102 tests/unit/AS-120` (0)
`npm test` (0)

## Decisions made
- MAX_QUANTITY 99 -> 20; "+" button disabled when quantity >= MAX_QUANTITY.
- Server (submit_order, migration 20261217110000) already rejects quantity >20 per line; verified by live test (AS-120 suite, quantity 21 -> invalid_quantity). No new migration.
- Split across lines: client addToCart merges by productId so the cart cannot hold the same product twice; spec requires only per-item limit, so no server-side aggregation added.

## Out-of-scope work needed
Optional: server-side aggregate cap per product across lines in one submit_order call (only reachable by crafted API calls).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: no server aggregation across duplicate product lines (AS-176 says per item; UI cannot produce it).

## Notes for the next worker
Manual: 1) open menu, add item, press "+" 20 times; 2) "+" becomes disabled at 20; 3) quantity stays 20.
