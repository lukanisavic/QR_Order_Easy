# Handoff: F058 — Pozivi konobara i plaćanje u listi

## Status
COMPLETE

## Assertions covered
AS-133: PASS — unit (prikaz sa nazivom stola i vrstom, zvuk tačno jednom po vrsti, zatečeni bez zvuka) + živi test (čitanje samo vlastitog lokala) + e2e sa dva panela
AS-134: PASS — unit (akcija: zabranjeno, neispravan unos, već riješeno, nije pronađeno, mreža, dvoklik) + živi test baze (ko/kada upisuje baza, lažni resolved_by/ime/vrijeme se pregaze, ne može se ponovo otvoriti ni preuzeti, tuđi lokal netaknut) + e2e (nestaje kod oba panela)
AS-130: PASS — regresija: kartica nestane dok je sopstveno odbijanje u toku, pa akcija uspije → samo poruka o uspjehu (test pada bez ispravke)
AS-132: PASS — regresija: null iz pojedinačnog čitanja više nije trajan; lista koja je počela poslije vraća porudžbinu, starija je ne oživljava, pravo brisanje ostaje trajno

## Files changed
supabase/migrations/20261223100000_service_requests_resolve_guard.sql
src/lib/staff/requests.ts
src/lib/staff/requests-query.ts
src/lib/staff/request-actions.ts
src/lib/staff/orders.ts
src/lib/realtime/orders-channel.ts
src/lib/sound/engine.ts
src/app/osoblje/actions.ts
src/app/osoblje/layout-content.tsx
src/components/staff/service-request-card.tsx
src/components/staff/order-board.tsx
src/components/staff/order-actions.tsx
src/components/staff/staff-orders-provider.tsx
messages/sr.json
messages/en.json
tests/unit/AS-133-AS-134-staff-service-requests.test.tsx
tests/unit/AS-133-AS-134-service-requests-live.test.ts
tests/unit/AS-029-rls-venue-status.test.ts
tests/e2e/AS-133-AS-134-staff-service-requests.spec.ts
missions/20261212-224210/handoffs/evidence/F058-service-request.png
missions/20261212-224210/handoffs/F058-handoff.md

## Commands run
`npm test` (0 za F058 i sve ostalo osim AS-029 probe; AS-029 ispravljen i ponovo pokrenut posebno: 6 passed; ukupno prije ispravke 1096/1097)
`npx tsc --noEmit` (0)
`npx eslint src tests/unit/AS-133* tests/e2e/AS-133*` (0)
`npx playwright test AS-133-AS-134 --project=desktop-chromium` (0, 1 passed)
`npx vitest run tests/unit/AS-133-AS-134` (0, 24 + 7 passed)
Supabase MCP: execute_sql (pg_get_functiondef service_requests_guard, trigger, politike), apply_migration service_requests_resolve_guard

## Decisions made
- Verifikovano kroz MCP: stari trigger štitio samo id/venue/sto/token/vrstu/created_at; resolved_by, resolved_by_name, vrijeme i poništavanje su PROLAZILI. Zatvoreno migracijom: baza pri rješavanju sama upisuje resolved_at=now(), resolved_by=auth.uid(), ime (display_name, a ako je prazan username, kao orders_snapshot_staff_names); riješen zahtjev se ne mijenja; resolved_by bez resolved_at je zabranjen. Superadmin i servisna sesija zaobilaze ograničenja.
- Rješavanje je uslovna izmjena (`resolved_at is null`): drugi zaposleni dobija 0 redova → „already_resolved“ → info poruka, ne greška.
- Isti provider i isti Realtime kanal (druga postgres_changes pretplata na service_requests); pravila redoslijeda: riješeno je kraj puta (rang 1), stariji „otvoren“ odgovor ga ne oživljava; rezervno učitavanje na 30 s i oznaka prekida važe i za zahtjeve (isti reload).
- Praćenje zahtjeva je uključeno samo kad layout proslijedi `initialRequests` (undefined = isključeno), pa stari testovi/provider bez zahtjeva rade neizmijenjeno.
- Zvuk: engine.play(kind) prima vrstu (order/waiter/pay_card/pay_cash); trenutno isti signal (poseban zvuk radi F097, plaćanje F098). Zatečeni zahtjevi ne sviraju; novi tačno jednom (tracker + skup već odsviranih).
- Ispravka 1: u cleanup-u kartice poruka „već obradio neko drugi“ se ne prikazuje dok je sopstveni zahtjev u toku (lock).
- Ispravka 2: `noteMissing` + `soft` mapa; učitavanje liste dobija redni broj početka; null iz fetchOrderById/fetchRequestById označava privremeno, a lista koja je počela poslije toga vraća red. onDelete ostaje trajno.
- Izmijenjen AS-029-rls-venue-status test: probe „service_requests.update“ je upisivao resolved_by_name='hack' na otvoren zahtjev, što je sada ispravno zabranjeno; zamijenjeno legitimnim rješavanjem (staff proba koristi drugi zahtjev sr2).

## Out-of-scope work needed
Nema. (F097/F098: poseban zvuk po vrsti i iznos za plaćanje; engine već prima vrstu.)

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: Naziv stola za zahtjev se čita spajanjem sa tables (name, a ako je prazan broj stola), jer service_requests nema snapshot naziva.

## Notes for the next worker
Manuelni scenario: 1) gost pritisne „Platiti karticom“ za Sto 5; 2) kod oba zaposlena istog lokala u /osoblje se u roku od par sekundi pojavi žuta kartica „Sto 5 — Plaćanje karticom“; 3) jedan klikne „Riješeno“ — kartica nestaje kod oba, a u bazi je upisano ko je riješio. Screenshot: missions/20261212-224210/handoffs/evidence/F058-service-request.png. Migracija je već primijenjena na živu bazu preko MCP-a. CI rezultat je u poruci povratka.
