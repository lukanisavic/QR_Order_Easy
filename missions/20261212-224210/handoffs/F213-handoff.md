# Handoff: F213 — Baza: grupe Piće/Hrana i prva grupa

## Status
COMPLETE

## Assertions covered
AS-198: PASS — vlasnik mijenja grupu svoje kategorije (živi test); baza odbija sve osim pice/hrana i null; tuđi vlasnik i gost ne mogu. Ekran za vlasnika je F214.
AS-199: PASS (samo sloj podataka) — get_guest_menu vraća menu_group svake kategorije uz sva ranija polja; dugmad PIĆE/HRANA su F216.
AS-200: PASS (samo sloj podataka) — podrazumijevano pice; vlasnik može upisati hrana i gostov RPC to vraća; izbor u podešavanjima je F214, otvaranje grupe F216.
AS-081: PASS — zaposleni ne mijenja ni grupu kategorije ni prvu grupu (0 izmijenjenih redova, vrijednosti iste).

## Files changed
supabase/migrations/20261231320000_category_menu_groups.sql (novo)
supabase/migrations/README.md
src/lib/menu/groups.ts (novo)
src/lib/guest/resolve.ts
src/lib/supabase/database.types.ts
src/lib/demo/demo-venue.ts
tests/unit/AS-198-AS-199-AS-200-menu-groups.test.ts (novo)
tests/unit/AS-081-AS-198-AS-200-menu-groups-live.test.ts (novo)
tests/unit/AS-164-demo-venue-seed.test.ts (samo dodat jedan test)
missions/20261212-224210/handoffs/F213-handoff.md

## Commands run
MCP `execute_sql` (čitanje: definicije, grantovi, politike, okidači; brojevi i md5 prije izmjene) (0)
MCP `execute_sql` probna migracija u `begin` + namjerna greška (sve poništeno; poslije 0 novih kolona) (0)
MCP `apply_migration category_menu_groups` — jednom, uspjelo; živa verzija 20261225212236
MCP `list_migrations`, `generate_typescript_types` (0)
`npm test` podijeljeno: offline (`--fileParallelism --maxWorkers=3`, 233 fajla) i živi serijski u tri dijela, pa `vitest run --merge-reports --coverage` (0) — 292 fajla prošla, 1 preskočen; 2197 testova prošlo, 2 preskočena; pokrivenost 95,72 / 93,25 / 94,49 / 96,71 %
`npm run lint` (0; 2 upozorenja iz starog `.vitest/cov-live`), `npm run typecheck` (0), `npm run build` (0)
`git push origin main` (0) — a2b31050275c08a8a651c7b6e98a6b7d906d6a5f
curl produkcije sa starim kodom (d58d3be) i novom bazom: /m/<token demo stola 1> 200, kategorije se prikazuju (0)
GitHub javni REST API na a2b3105: CI success (verify, e2e), Deploy smoke success, Perf (LCP) success; `/api/version` = a2b3105; demo meni 200 i prikazuje kategorije (0)

### Demo lokal prije i poslije (md5 ostalih kolona, identično i poslije svih testova)
lokal 1 (5dfc2ad7…), kategorije 7 (ffd2c25b…, bez menu_group), proizvodi 25 (a9e4c80c…), stolovi 6 (c81b1ff4…), porudžbine 1 (791f24e0…), stavke 2 (516cc889…), zahtjevi 4 (0c62185c…), profili 3, auth nalozi 3 (f474824c…, sa hešom lozinke), fajlovi 0, poruke 0.

## Decisions made
- Imena polja za F214 i F216:
  - kolona `categories.menu_group` text not null default 'pice', check in ('pice','hrana') (`categories_menu_group_check`)
  - kolona `venues.first_menu_group` text not null default 'pice', check in ('pice','hrana') (`venues_first_menu_group_check`)
  - `get_guest_menu`: `categories[].menu_group` i `venue_first_menu_group` na vrhu
  - tipovi: `GuestCategory.menu_group`, `GuestMenuData.venue_first_menu_group` (opcioni u tipu da stari test podaci ostanu ispravni; `resolveState` ih uvijek popunjava)
  - `src/lib/menu/groups.ts`: `MENU_GROUPS`, `MenuGroup`, `DEFAULT_MENU_GROUP`, `toMenuGroup()`
- text + check, ne enum: dodavanje vrijednosti i povratak su jednostavniji.
- Bez novih grantova i politika: nema grantova po kolonama, tabelarni grantovi daju anon-u ništa, a `categories_update`/`venues_update` već dopuštaju samo vlasnika svog živog lokala i superadmina (plus RESTRICTIVE `session_alive`). `venues_guard` ne pokriva novu kolonu, pa je vlasnik smije pisati. ACL, SECURITY DEFINER i search_path funkcije poslije izmjene isti.
- Razvrstavanje postojećih: hrana samo kad naziv jasno kaže hranu i ne pominje piće. Uživo: Kafa, Sokovi, Pivo, Kokteli, Čaj = pice; Sendviči, Deserti = hrana. Nejasnih kategorija u živoj bazi nije bilo (nejasni primjeri poput „Hrana i piće“ ili „Ostalo“ bi ostali pice).
- Seed: nove demo kategorije dobijaju grupu; postojeće se pri ponovnom pokretanju ne mijenjaju. Novi lokali dobijaju `first_menu_group` iz default-a. Seed sada traži bazu sa migracijom.
- Upis iz aplikacije (akcije, forme) namjerno nije dodat; to je F214.

### Rollback SQL
Prvo vratiti kod (revert a2b3105, jer seed piše menu_group), pa primijeniti funkciju `get_guest_menu` iz `supabase/migrations/20261231260000_m5_minor_fixes.sql` (dio `create or replace function public.get_guest_menu`; grantovi ostaju), pa:
```sql
alter table public.categories drop column menu_group;
alter table public.venues drop column first_menu_group;
```
Redoslijed je važan: funkcija prije brisanja kolona. Brisanje kolona gubi izbore vlasnika.

## Out-of-scope work needed
- F214: izbor grupe u formama kategorija (vlasnik i superadmin), izbor prve grupe u podešavanjima; `createCategory`/`renameCategory` u `src/lib/menu/categories.ts` još ne primaju grupu.
- F216: dugmad PIĆE/HRANA i otvaranje na `venue_first_menu_group`.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: imena `menu_group` i `first_menu_group` (riječ „group“ je rezervisana u SQL-u).
AUTONOMOUS_DECISION: bez snimaka ekrana i provjera izgleda iz Definition of done — ovaj feature nema vizuelnu promjenu.

## Notes for the next worker
- Živi test ovog feature-a pravi dva test lokala i briše ih po id-u; CI ga vrti na lokalnom steku.
- Za provjeru `staff` prava zaposleni mora vidjeti red (select) prije pokušaja izmjene, inače test ne dokazuje ništa.
- Korišteni MCP alati: execute_sql, apply_migration, list_migrations, generate_typescript_types.
