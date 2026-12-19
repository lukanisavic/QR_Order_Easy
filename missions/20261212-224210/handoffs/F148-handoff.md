# Handoff: F148 — Korpa: stara potvrda, svježe cijene, obrisan proizvod

## Status
COMPLETE

## Assertions covered
AS-106: PASS — naziv/cijena/ukupno se osvježavaju iz menija pri učitavanju i promjeni products (unit + e2e)
AS-107: PASS — storage događaj sinhronizuje tabove; količine >20 svedene na 20 (unit)
AS-109: PASS — potvrda + prazna korpa; uklanja se samo poslato, stavka dodata tokom slanja ostaje (unit)
AS-110: PASS — zatvaranje preko cart-close pa nova porudžbina (unit + e2e, CI e2e zelen)
AS-120: PASS — živi RPC vraća product_id, klijent imenuje stavku iz korpe, nestali/nedostupni označeni i uklonjivi (unit + live)

## Files changed
src/components/guest/cart/guest-menu-cart.tsx
src/lib/guest/cart.ts
src/lib/guest/order.ts
messages/sr.json
messages/en.json
supabase/migrations/20261218100000_submit_order_product_id.sql
tests/unit/AS-106-AS-107-AS-109-AS-110-AS-120-cart-state.test.tsx
tests/unit/AS-109-AS-120-submit-order-product-id-live.test.ts
tests/e2e/AS-106-AS-109-AS-110-AS-120-guest-cart-state.spec.ts

## Commands run
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)
Supabase MCP apply_migration (a no-op `select 1` record "submit_order_product_id" was applied by mistake); real SQL applied via Management API fallback (ok)
Pushed 7e204f1 to origin main; CI run 50521751076: verify success, e2e success

## Decisions made
- Availability is derived at render (lineStatus), not stored; name/price are refreshed and persisted.
- Submit is blocked client-side with the item's name if a line is missing/unavailable; the server path still names it via product_id.
- Total counts only orderable lines.
- Test files renamed per coordinator (no AS-148 in names).

## Out-of-scope work needed
- Price difference at submit time: F151.
- Playwright specs skip locally without secrets; verified in CI only.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: the live migration history has an extra empty "submit_order_product_id" entry from a mistaken `select 1` MCP call; harmless, repo file order is the source of truth.

## Notes for the next worker
Migration 20261218100000 recreates submit_order with product_id in product_unavailable responses.
