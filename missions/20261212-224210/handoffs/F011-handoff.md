# Handoff: F011 — RLS pravila za sve tabele

## Status
COMPLETE

## Assertions covered
AS-057: PASS — živi test: vlasnik A vidi samo svoje porudžbine/stavke, ne čita ni mijenja porudžbine lokala B.
AS-058: PASS — vlasnik A ne može update/delete/insert proizvoda i kategorija lokala B, ni premjestiti svoj proizvod u B; svoje može.
AS-059: PASS — zaposleni A vidi samo porudžbine i stolove lokala A; ne mijenja porudžbine B ni sadržaj (note) svoje.
AS-062: PASS — anon ne čita ni jednu tabelu (profiles, venues, ...) i ne može insert; staff vidi samo svoj profil, vlasnik samo svoj lokal.
AS-081: PASS — zaposleni direktnim pozivom ne mijenja cijenu/naziv/kategoriju, ne briše ni ne dodaje proizvod; smije samo is_unavailable (i samo svog lokala).

## Files changed
supabase/migrations/20261213120000_rls_policies.sql
tests/unit/AS-081-rls-policies.test.ts
missions/20261212-224210/handoffs/F011-handoff.md

## Commands run
Supabase Management API POST /database/query (migracija, 201)
Supabase Management API GET advisors/security (200): nema nalaza (ni ERROR ni WARN); advisors/performance: samo INFO
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- MCP alati nedostupni; Management API kao u F008–F010 (token nikad ispisan).
- Pomoćne funkcije (security definer, stable, search_path='') u šemi `private` (nije izložena API-ju, bez advisor upozorenja): private.app_role(), private.app_venue_id(), private.is_superadmin(). Imena razlikuju od spec-a (`current_role` je rezervisana riječ u Postgres-u).
- Ograničenje kolona rješeno BEFORE UPDATE okidačima (private.*_guard), jer kolonska prava ne razlikuju vlasnika od zaposlenog (obje su Postgres uloga authenticated). Okidači se primjenjuju samo kad je auth.uid() not null, pa service_role/migracije nisu pogođeni.
- products: zaposleni update samo is_unavailable; vlasnik/superadmin sve. venues: vlasnik samo naziv/logo/boja (status, trial_ends_at, paid_until samo superadmin). profiles: korisnik samo svoj display_name; insert/delete samo superadmin (nalozi zaposlenih idu server-side service_role). orders: staff/vlasnik mijenjaju samo tok statusa (note, table_id, device_token, daily_number zaključani); service_requests: samo resolved_*.
- order_items politike idu preko exists(orders ...); samo vlasnik piše, zaposleni čita.
- Vlasnik: puni CRUD nad redovima svog venue_id. Staff: select svog lokala + gore navedeni update.
- anon: bez politika i bez grantova; guest tok ide kasnije preko security definer RPC-a.
- Realtime publikacija supabase_realtime: dodate orders, service_requests, products (idempotentno).
- Status lokala (disabled/pending/rejected) se ne provjerava u RLS-u (gate je u aplikaciji, F017); pristup nije širi od vlastitog lokala.
- database.types.ts nije regenerisan: tabele/kolone se nisu mijenjale, private šema nije izložena.

## Out-of-scope work needed
- Guest RPC funkcije (meni po tokenu stola, slanje porudžbine, zahtjevi, lista porudžbina uređaja 4h) — kasnije funkcije.
- Provjera da je lokal aktivan/ne-disabled u aplikaciji (F017).
- Superadmin test sa stvarnim JWT-om nije pisan (superadmin politike postoje u svakoj tabeli; seed superadmina je u zasebnoj funkciji).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Šema `private` i imena app_role/app_venue_id/is_superadmin umjesto public.current_role()/... radi rezervisane riječi i da funkcije ne budu izložene preko API-ja.
AUTONOMOUS_DECISION: Zaštita kolona okidačima umjesto RPC-a, tako da direktni UPDATE ostaje siguran.

## Notes for the next worker
- Ručna provjera (3 koraka): 1) `npm test` (tests/unit/AS-081-rls-policies.test.ts, 7 testova, živa baza); 2) prijavi se kao zaposleni i pokušaj `update products set price=1` -> greška 42501; 3) anon `select * from profiles` -> prazno.
- Side-effect test: lokal B (proizvod, status) ostaje netaknut nakon svih pokušaja.
- Performanse: advisor INFO za nekorišćene indekse/FK bez indeksa (orders/products/service_requests) — nije ERROR.
- Realtime: authenticated klijenti dobijaju događaje samo za redove koje RLS select dozvoljava.
