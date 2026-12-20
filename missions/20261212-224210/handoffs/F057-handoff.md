# Handoff: F057 — Pomjeranje statusa i usklađivanje panela

## Status
COMPLETE

## Assertions covered
AS-131: PASS — unit (sljedeći korak samo naprijed, loš/nazadni status odbijen bez poziva baze, zabranjeno, mreža, dvoklik šalje jednom, „već obradio neko drugi“) + živi test (preskakanje i vraćanje odbijeni od baze, served_by/served_by_name tačni, tuđi lokal not_found, druga porudžbina netaknuta) + e2e
AS-132: PASS — živi Realtime test (druga sesija istog lokala vidi promjenu < 2 s) + e2e sa dva browser konteksta (< 2 s za svaki korak) + unit trke (obrnuti redosljed fetch-eva, odgovor akcije stariji od Realtime-a, reload koji prelazi preko nove porudžbine, rezervno učitavanje na 30 s i oznaka prekida poslije 2 uzastopna neuspjeha)

## Files changed
src/lib/staff/order-actions.ts
src/lib/staff/orders.ts
src/app/osoblje/actions.ts
src/components/staff/order-actions.tsx
src/components/staff/order-board.tsx
src/components/staff/staff-orders-provider.tsx
messages/sr.json
messages/en.json
tests/unit/AS-131-AS-132-order-advance.test.tsx
tests/unit/AS-131-AS-132-order-advance-live.test.ts
tests/e2e/AS-131-AS-132-order-advance.spec.ts
missions/20261212-224210/handoffs/evidence/F057-second-panel.png
missions/20261212-224210/handoffs/F057-handoff.md

## Commands run
`npm test` (0; 150 fajlova, 1066 testova prošlo)
`npx eslint src tests/unit/AS-131-AS-132*` (0)
`npx tsc --noEmit` (0)
`npx playwright test AS-131-AS-132 --project=desktop-chromium` (0, 1 passed)
Supabase MCP: execute_sql (provjera da su orders u publikaciji supabase_realtime; jesu) — bez izmjena šeme
Živi test AS-131-AS-132-order-advance-live (0, 3 passed)

## Decisions made
- Jedan put do baze: proširen postojeći order-actions.ts / osoblje/actions.ts novom `advanceOrder` / `advanceOrderAction(orderId, to)`; zove isti rpc set_order_status. `to` je zod enum samo preparing/ready/served, pa nazad/preskok ne stiže ni do baze; baza ostaje izvor istine (invalid_transition).
- Dugme „sljedeći status“ (OrderAdvance) na kartici: Počni pripremu → Spremno → Posluženo; pending i dalje ima Prihvati/Odbij.
- Pravilo redosljeda: provider pamti najviši viđeni rang statusa po porudžbini (pending 0 … served/rejected 4); Realtime fetch, reload i odgovor akcije (applyOrder) stariji od viđenog odbacuju; servirana/nestala porudžbina se ne može oživjeti starim odgovorom. reload se ponavlja (do 3 puta) ako je tokom njega stigao događaj.
- Rezervno tiho učitavanje na 30 s dok je tab vidljiv; 2 uzastopna neuspjeha (tiha ili ne) pokazuju oznaku „Veza prekinuta“, uspjeh je gasi.
- Dijalog za odbijanje: ako kartica nestane dok je dijalog otvoren a nije naša radnja, toast „Ovu porudžbinu je već obradio neko drugi.“
- served_by/served_by_name upisuje baza (trigger); provjereno živim testom i e2e.

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Prag oznake prekida veze za tiha učitavanja postavljen na 2 uzastopna neuspjeha (SILENT_FAILURES_BEFORE_WARNING), jer spec kaže „više puta uzastopno“ bez broja.

## Notes for the next worker
Manuelni scenario: 1) dva zaposlena otvore /osoblje istog lokala; 2) prvi prihvati porudžbinu pa klikne „Počni pripremu“ — kod drugog status postaje „U pripremi“ za manje od 2 s; 3) drugi klikne „Spremno“ pa „Posluženo“ — kartica nestaje kod oba. Screenshot: missions/20261212-224210/handoffs/evidence/F057-second-panel.png. Živi Realtime test mora sačekati ~2,5 s poslije SUBSCRIBED prije izmjene (pretplata na promjene baze se aktivira kasnije). CI rezultat je u poruci povratka.
