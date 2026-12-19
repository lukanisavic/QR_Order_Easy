# Handoff: F157 — Rubni slučajevi slanja porudžbine

## Status
COMPLETE

## Assertions covered
AS-107: PASS — korpa ostaje u localStorage; UI test reload (lost response + reload) učitava korpu i šalje isti ključ
AS-108: PASS — prazna korpa odbijena; ključ idempotencije preživljava reload, novi ključ poslije uspjeha/isteka, radi bez randomUUID i uz blokiran storage
AS-176: PASS — isti UUID velikim/malim slovima je jedan proizvod: zod šema (unit) i živa baza (zbir 21 -> invalid_quantity, ništa upisano)

## Files changed
src/lib/guest/order.ts
src/components/guest/cart/guest-menu-cart.tsx
supabase/migrations/20261221100000_submit_order_uuid_sum.sql
tests/unit/AS-108-AS-118-AS-120-AS-121-AS-176-submit-order-robustness-live.test.ts
tests/unit/AS-108-AS-120-AS-121-AS-176-submit-robustness-ui.test.tsx
tests/unit/AS-114-AS-115-service-buttons.test.tsx
missions/20261212-224210/handoffs/F157-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
10 consecutive runs of the two UI test files together (32 tests each) (0 each)
`npm test` (0) — 134 files, 907 tests passed first attempt; branch coverage 90.68%
Supabase migration submit_order_uuid_sum applied earlier by previous worker (not re-applied)

## Decisions made
- Migration groups by (product_id)::uuid; rest of submit_order unchanged. Zod schema lowercases ids for the sum.
- Attempt key stored per table in localStorage (qr-order-attempt:<tableId>) with fingerprint and timestamp, TTL 10 min; in-memory Map fallback when storage throws; cleared on final response (success or non-network error).
- newId(): randomUUID, else getRandomValues, else Math.random; also used for getDeviceToken.
- Flaky tests: cause was clicking a button right after an async result while it was still disabled (transition pending); fixed by waiting for enabled state in AS-108 retry test and four AS-114/115 service-button spots. No timeouts raised, no assertions weakened.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
Supabase MCP / history used by previous worker to apply the migration. supabase/.temp/ intentionally left uncommitted.
