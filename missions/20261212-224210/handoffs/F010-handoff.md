# Handoff: F010 — Tabele stolova, porudžbina i poziva

## Status
COMPLETE

## Assertions covered
AS-057: PASS — živi test: anon i vlasnik lokala A ne vide ni mijenjaju orders/order_items/service_requests lokala B; red ostaje nepromijenjen (RLS bez politika, pozitivni pristup dolazi u F011).
AS-059: PASS — živi test: zaposleni lokala A i anon ne vide stolove i porudžbine lokala B i ne mogu ih ubaciti.

## Files changed
supabase/migrations/20261213110000_tables_orders.sql
src/lib/supabase/database.types.ts
tests/unit/AS-057-orders-schema.test.ts
missions/20261212-224210/handoffs/F010-handoff.md

## Commands run
Supabase Management API POST /database/query (migracija, 201)
Provjera relrowsecurity za tables, orders, order_items, service_requests = true (201)
Supabase Management API GET /types/typescript (200) -> database.types.ts
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- MCP alati nedostupni; Management API kao u F008/F009 (token nikad ispisan).
- tables: token default 64 hex znaka (dva uuid-a), unique + CHECK >= 22; unique (venue_id, number); unique (id, venue_id) za složene FK.
- orders/service_requests: složeni FK (table_id, venue_id) -> tables(id, venue_id) pa sto ne može biti iz drugog lokala.
- orders.note (opšta napomena ≤200, odluka #3); stavke imaju note ≤200, quantity 1–20 (#4), product_id on delete set null, snapshot naziva i cijene.
- daily_number: BEFORE INSERT trigger sa advisory lock-om po (lokal, dan), dan u Europe/Podgorica (order_day kolona), unique (venue_id, order_day, daily_number).
- accepted_by/served_by/resolved_by FK na profiles ON DELETE SET NULL; *_name snimak imena (display_name ili username) puni trigger; istorija preživi brisanje zaposlenog (testirano).
- service_requests: created_at + indeks (device_token, kind, created_at) za 1-minutni cooldown; parcijalni indeks otvorenih zahtjeva.
- RLS uključen bez politika, anon revoke, GRANT za service_role i authenticated.

## Out-of-scope work needed
- F011: RLS politike (vlasnik/zaposleni svog lokala; gost anon preko server rute sa service_role ili posebne politike).
- Validacija prelaza statusa i obaveznih vremenskih oznaka radi aplikacija.
- order_items nema venue_id; politike u F011 moraju koristiti join na orders.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Dodane kolone orders.note, order_day, *_name i unique (venue_id, number) na tables radi odluka #3/#5 i integriteta.

## Notes for the next worker
- Ručna provjera (3 koraka): 1) `npm test`; 2) SQL `select relname, relrowsecurity from pg_class where relname in ('tables','orders','order_items','service_requests')` -> true; 3) anon `select * from orders` vraća prazno.
- Side-effect: testovi potvrđuju da drugi lokal ostaje netaknut (daily_number, broj stolova).
