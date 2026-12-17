# Handoff: F046 — Slanje porudžbine (serverska provjera)

## Status
COMPLETE

## Assertions covered
AS-108: PASS — prazna korpa: nema dugmeta za slanje (UI + e2e), RPC vraca empty_cart i nista ne upisuje (live)
AS-109: PASS — potvrda sa brojem "#N", korpa prazna i u localStorage (UI unit + e2e)
AS-118: PASS — korpa/meni nemaju plaćanje (unit + e2e tekst provjera)
AS-120: PASS — nedostupan/skriven proizvod odbijen, poruka sadrži naziv; ništa se ne upisuje (live + UI + e2e)
AS-121: PASS — server prima samo product_id/quantity/note; podmetnuta cijena/naziv se ignorišu (live RPC + zod strict)
AS-077: PASS — promjena cijene/naziva proizvoda ne mijenja stavku (live)
AS-078: PASS — brisanje proizvoda: stavka zadrži naziv i cijenu, product_id postaje NULL (live)
(AS-092 gostova polovina: PASS — anon RPC odbija neaktivan sto; e2e kroz pravu gostovu rutu bez service ključa za poziv)

## Files changed
supabase/migrations/20261217110000_submit_order_rpc.sql
src/lib/guest/order.ts
src/app/m/[token]/actions.ts
src/app/m/[token]/page.tsx
src/components/guest/cart/guest-menu-cart.tsx
messages/sr.json
messages/en.json
tests/unit/AS-108-order-logic.test.ts
tests/unit/AS-109-order-submit-ui.test.tsx
tests/unit/AS-120-submit-order-live.test.ts
tests/e2e/AS-108-AS-109-AS-120-AS-092-guest-order-submit.spec.ts
missions/20261212-224210/handoffs/evidence/F046-order-confirmation-*.png

## Commands run
Supabase MCP list_tables, execute_sql (constraints/triggers/functions introspection)
Supabase MCP apply_migration submit_order_rpc (success)
`npm run typecheck` (0)
`npm run lint` (0)
`npx playwright test tests/e2e/AS-108-AS-109 --project=desktop-chromium --project=pixel-7` (0, 2 passed)
`npm test` (0)

## Decisions made
- Postgres RPC `public.submit_order(p_table_token, p_device_token, p_items, p_note)` SECURITY DEFINER, search_path '', grant anon. Returns jsonb {ok,...}; error keys mapped client-side. Existing triggers fill daily_number, order_day and table_name (F100).
- Opšta napomena porudžbine ide u orders.note (FUNKCIONALNE-ODLUKE #3); napomena stavke u order_items.note.
- Dijeljena zod šema u src/lib/guest/order.ts (strict stavke -> cijena/naziv odbijeni); server action radi zod pa RPC (anon klijent).
- Neobrisan MAX_QUANTITY=99 u cart.ts (postojeći test F044 ga provjerava); server odbija >20 sa invalid_quantity (poruka u UI). Vidi Out-of-scope.
- Nepoznat/tuđi proizvod daje product_unavailable bez naziva (generička poruka).

## Out-of-scope work needed
- F095 (AS-176): spustiti MAX_QUANTITY u src/lib/guest/cart.ts na 20 i ažurirati test AS-102 (očekuje 99) — sada gost može staviti >20 u korpu, ali server odbija sa porukom.
- Generisanje src/lib/supabase/database.types.ts nije rađeno (rpc je untyped klijent).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: GuestMenuCart prop `token` je opcionalan da postojeći testovi korpe ostanu nepromijenjeni.

## Notes for the next worker
- Manual scenario (3 koraka, lokalni dev server, izvršen kroz Playwright): 1) otvori /m/<token>, dodaj 2x Espresso + napomenu, 2) označi Sok nedostupnim i pošalji -> greška sa nazivom, ukloni ga, pošalji -> potvrda "#1", korpa 0, 3) deaktiviraj sto, pošalji ponovo -> greška, nema novih porudžbina.
- Screenshot: missions/20261212-224210/handoffs/evidence/F046-order-confirmation-{desktop-chromium,pixel-7}.png
- Playwright ne učitava .env; `set -a; . ./.env` prije pokretanja e2e lokalno.
