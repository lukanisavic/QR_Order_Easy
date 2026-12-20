# Handoff: F052 — Aktivne porudžbine uživo

## Status
COMPLETE

## Assertions covered
AS-122: PASS — e2e sa tri konteksta (zaposleni, gost, zaposleni drugog lokala): kartica se pojavi < 2 s od potvrde gostu, bez ponovnog učitavanja stranice (navigation entries nepromijenjen); unit testovi događaja/duplikata/reconnecta
AS-123: PASS — e2e i unit: naziv stola, stavke sa količinom, napomena stavke, opšta napomena, ukupno (6,50 €)

## Files changed
src/lib/staff/orders.ts
src/lib/staff/orders-query.ts
src/lib/realtime/orders-channel.ts
src/components/staff/order-board.tsx
src/components/staff/active-orders.tsx
src/app/osoblje/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-122-AS-123-staff-orders.test.tsx
tests/unit/AS-123-staff-orders-query.test.ts
tests/unit/AS-034-area-pages.test.tsx
tests/e2e/AS-122-AS-123-staff-orders-live.spec.ts
tests/helpers/guest-e2e.ts
missions/20261212-224210/handoffs/evidence/F052-staff-orders.png
missions/20261212-224210/handoffs/F052-handoff.md

## Commands run
`npm test` (0 za sve osim jednog prolaznog ECONNRESET u AS-081 živoj bazi; AS-081 ponovo samo: 7/7 prolazi; ostalih 142 fajla, 978 testova prolaze)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test AS-122-AS-123 --project=desktop-chromium` (0)
Supabase MCP nije korišten; publikacija supabase_realtime za orders i RLS provjereni čitanjem migracije 20261213120000_rls_policies.sql (bez izmjena baze).

## Decisions made
- Server komponenta ActiveOrders (requireRole + početno učitavanje preko RLS klijenta) unutar PageGuard; klijentska OrderBoard drži listu u stanju.
- Realtime: postgres_changes na orders filtrirano venue_id; na svaki događaj dohvata se cijela porudžbina sa stavkama (nikad kartica bez stavki; order_items nije u publikaciji, a stavke se upisuju u istoj transakciji).
- Reconnect (SUBSCRIBED) i povratak taba iz pozadine ponovo učitavaju listu; oznaka „Veza prekinuta“ dok nema veze; token refresh prosljeđuje se u realtime.setAuth.
- Najstarija prva, bez duplikata (upsert po id-u); aktivne = pending/accepted/preparing/ready.
- Ukupno se računa u centima iz snimljenih cijena stavki.
- tests/unit/AS-034-area-pages.test.tsx dobio mock za ActiveOrders (server-only uvoz); Fixture.user prima i ulogu staff.

## Out-of-scope work needed
service_requests na ovoj tabli (F-poziv konobara) i akcije nad porudžbinom (prihvati/odbij) rade drugi featurei; zvuk (F097).
Prazno stanje nema dugme za prvu akciju (nema smislene akcije prije F053+).

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Prazno stanje je samo poruka, jer za osoblje nema „prve akcije“ na ovom ekranu.

## Notes for the next worker
Manuelni scenario: prijavi se kao zaposleni (/osoblje), na drugom uređaju skeniraj QR stola i pošalji porudžbinu; kartica se pojavi bez osvježavanja. Screenshot: missions/20261212-224210/handoffs/evidence/F052-staff-orders.png. Pokrivenost novih fajlova 97% linija. CI rezultat je u poruci povratka.
