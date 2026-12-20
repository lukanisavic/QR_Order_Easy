# Handoff: F159 — Pouzdano ponovno slanje i usklađeni tabovi

## Status
COMPLETE

## Assertions covered
AS-106: PASS — naziv/cijena iz menija samo izvedeni za prikaz i slanje (expectedPrices = cijene koje gost vidi), localStorage se ne prepisuje
AS-107: PASS — stari format korpe se učitava; dva taba sa različitim menijem se smiruju (< 3 kruga)
AS-110: PASS — opšta napomena preživljava osvježavanje (isti ključ), brisanje ključa pri pražnjenju korpe, mrežna poruka + dugme „Moje porudžbine“, ključ iz memorije kad se skladište ne može pisati
AS-120: PASS — greška se briše pri promjeni korpe/napomene (i price_changed tek kad gost nešto promijeni)

## Files changed
src/components/guest/cart/guest-menu-cart.tsx
src/lib/guest/cart.ts
src/lib/guest/order.ts
messages/sr.json
messages/en.json
tests/unit/AS-106-AS-107-AS-110-AS-120-order-retry-and-tabs.test.tsx
tests/unit/AS-106-AS-107-AS-109-AS-110-AS-120-cart-state.test.tsx
missions/20261212-224210/handoffs/F159-handoff.md

## Commands run
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`vitest run` novog fajla na starom kodu: 10 od 14 testova pada (nova ponašanja)

## Decisions made
- Opšta napomena je u zasebnom ključu `qr-order-note:<sto>`, pa format korpe (`qr-cart:<sto>`, niz) ostaje nepromijenjen i stari se učitava; tabovi/reprodukcioni test i dalje koriste isti format.
- Ključ pokušaja se briše efektom kad broj stavki pređe iz >0 na 0 (ref počinje na 0, pa početno prazno stanje prije učitavanja ne briše).
- Greška se briše efektom na `items`/`orderNote`; price_changed više ne mijenja `items` (cijena dolazi iz `serverPrices` izvedeno), pa poruka ostaje dok gost sam ne promijeni.
- Mrežna greška (izuzetak ili res.error "network") prikazuje dugme koje zatvara korpu i otvara MyOrders.
- getAttemptKey uvijek upisuje i u memoriju; readAttempt pada na memoriju kad je localStorage prazan/nečitljiv.
- Stari test cart-state koji je tražio prepisivanje localStorage-a izmijenjen na suprotno (spec to uklanja).
- Nema izmjena baze; Supabase MCP nije korišten. Nema novih test podataka u živoj bazi.

## Out-of-scope work needed
Nema.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: napomena u zasebnom localStorage ključu umjesto promjene formata korpe, da bi stari format i tab-sinhronizacija ostali netaknuti.

## Notes for the next worker
Scrutiny reproduction test tabs.test.tsx / idem.test.tsx scenarios su pokriveni u novom test fajlu. CI rezultat je dopisan u commit poruku/izvještaj orkestratoru.
