# Handoff: F151 — Pouzdano slanje porudžbine

## Status
COMPLETE

## Assertions covered
AS-108: PASS — prazna korpa odbijena, ništa se ne upisuje; ponovljeni/istovremeni zahtjevi sa istim ključem daju jednu porudžbinu (živa baza)
AS-118: PASS — postojeći UI test (nema plaćanja) i poziv bez novih parametara i dalje rade
AS-120: PASS — obrisan proizvod: odbijeno uz product_id, klijent ga imenuje iz korpe; redovi proizvoda zaključani (FOR SHARE) + provjera broja upisanih stavki; test sa istovremenim brisanjem
AS-121: PASS — izmijenjena očekivana cijena => price_changed, ništa upisano, nove cijene vraćene; upisuje se uvijek cijena iz baze
AS-176: PASS — količine istog proizvoda u više redova se sabiraju (RPC i zod šema), >20 odbijeno

## Files changed
supabase/migrations/20261220100000_submit_order_robustness.sql
src/lib/guest/order.ts
src/app/m/[token]/actions.ts
src/components/guest/cart/guest-menu-cart.tsx
messages/sr.json
messages/en.json
tests/unit/AS-108-AS-118-AS-120-AS-121-AS-176-submit-order-robustness-live.test.ts
tests/unit/AS-108-AS-120-AS-121-AS-176-submit-robustness-ui.test.tsx

## Commands run
Supabase MCP apply_migration submit_order_robustness (ok, primijenjeno samo u završnom obliku)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 132 fajla, 885 testova, pokrenuto samo
git push origin main — vidi Notes za CI

## Decisions made
- Stara 4-parametarska submit_order je ispuštena u istoj migraciji, nova ima 6 parametara sa default-ima (idempotency_key, expected_prices): nema dvosmislenih preklapanja, stari pozivi rade.
- Idempotencija: advisory xact lock + provjera po (sto, uređaj, ključ) + parcijalni unique indeks kao zaštita; isti ključ sa drugog stola/uređaja pravi novu porudžbinu.
- Klijent: ključ po pokušaju vezan za otisak sadržaja korpe; ponavljanje poslije network/unknown greške koristi isti ključ, uspjeh/definitivna greška ga briše.
- price_changed: korpa se ažurira novim cijenama (zapamćene u stanju da ih zastarjeli meni ne vrati), gost potvrđuje ponovo.
- Nije uvedeno ograničenje broja porudžbina (discovery R1-29).

## Out-of-scope work needed
- src/lib/supabase/database.types.ts nije regenerisan (orders.idempotency_key nije u tipovima; kod ga ne koristi iz tipiziranog klijenta).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: price_changed ne briše stavke; samo ažurira cijene u korpi.

## Notes for the next worker
- Verifikacija na živoj bazi kroz testove (anon RPC). Live migracija ima MCP-ov timestamp, fajl u repou 20261220100000.
- CI: prvi push (e61afc5) pao na npm test jer je ukupna pokrivenost grana pala na 89,67% (prag 90%); dodati testovi za mapiranje price_changed i ključ; na 6f8ddf5 workflow CI (verify + e2e) je success (provjereno preko GitHub API-ja). Lokalno `npm test` (891 test, pokrivenost grana 90,5%) exit 0.
- Lokalno se jednom pojavio nepovezan pad AS-172 (tajmer, test AS-114-AS-115-service-buttons) pod opterećenjem; u ponovljenom pokretanju prošao.
