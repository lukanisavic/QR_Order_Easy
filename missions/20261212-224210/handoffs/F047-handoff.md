# Handoff: F047 — Dodatne porudžbine i „moje porudžbine“

## Status
COMPLETE

## Assertions covered
AS-110: PASS — nakon slanja gost dodaje proizvod i šalje drugu porudžbinu za isti sto (UI test, e2e pixel-7 + desktop, live RPC: druga porudžbina dobija broj 2 kad je šalje anon gost)
AS-113: PASS — get_device_orders vraća samo porudžbine tog device_token-a u lokalu stola u posljednja 4 sata; drugi uređaj, nepoznat token, drugi lokal i starije od 4h ne vraćaju ništa (live + UI + e2e)
AS-060: PASS — anon direktno čitanje orders/order_items vraća 42501 ili prazno; jedini put je RPC filtriran po tokenu uređaja (live test)

## Files changed
supabase/migrations/20261217120000_get_device_orders_rpc.sql
src/lib/guest/device.ts
src/components/guest/my-orders.tsx
src/components/guest/cart/guest-menu-cart.tsx
src/app/m/[token]/actions.ts
messages/sr.json
tests/unit/AS-113-device-orders-logic.test.ts
tests/unit/AS-110-AS-113-my-orders-ui.test.tsx
tests/unit/AS-113-AS-060-device-orders-live.test.ts
tests/e2e/AS-110-AS-113-AS-060-guest-device-orders.spec.ts
missions/20261212-224210/handoffs/evidence/F047-my-orders-*.png

## Commands run
Supabase MCP apply_migration get_device_orders_rpc (success)
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npx playwright test` AS-110/AS-108/AS-102/AS-105 pixel-7 + desktop-chromium (0, 8 passed)
`npm test` (0 after en.json parity fix; AS-058/AS-068 live suites flaky once under load, pass on rerun)

## Decisions made
- RPC `get_device_orders(p_table_token, p_device_token)` SECURITY DEFINER, search_path='', anon EXECUTE; vraća jsonb niz (max 50, 4h, po lokalu stola); nema nove anon SELECT politike.
- Device token reuse: postojeći `getDeviceToken` iz F046 (localStorage `qr-device-token`) re-exportovan iz device.ts, ne nova šema ključa.
- AS-110 ne traži novu logiku slanja (F046 već prazni korpu); pokriveno testovima. Numeracija (napomena orkestratora FU-3) je već nezavisna jer submit_order je SECURITY DEFINER; live test potvrđuje broj 2.
- Dugme „Moje porudžbine“ stavljeno na vrh menija (ne uz donje dugme korpe) jer Next dev overlay presreće klikove u donjem lijevom uglu na mobilnom profilu.

## Out-of-scope work needed
- database.types.ts ne sadrži nove RPC-ove (submit_order/get_device_orders); regenerisati kad bude potrebno.
- Next dev upozorenje „uncached data during prerendering“ na /m/[token] (postojeće, F0xx fetchGuestMenu).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: lista „Moje porudžbine“ je po lokalu (ne samo po stolu) za isti uređaj, prema „RPC vraća porudžbine tog uređaja za taj lokal“.

## Notes for the next worker
- Playwright ne učitava .env; za lokalno pokretanje e2e izvezi env (set -a; . .env.local) prije `npx playwright test`.
- Screenshot: missions/20261212-224210/handoffs/evidence/F047-my-orders-pixel-7.png
- Manual (3 koraka, lokalni server): 1) otvori /m/<token>, dodaj Espresso, pošalji (#1); 2) nazad na meni, dodaj Sok, pošalji (#2); 3) „Moje porudžbine“ prikazuje #1 i #2, ne i porudžbinu drugog uređaja.
