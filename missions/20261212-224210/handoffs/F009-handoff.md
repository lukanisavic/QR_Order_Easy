# Handoff: F009 — Tabele kategorija i proizvoda

## Status
COMPLETE

## Assertions covered
AS-058: PASS — živi testovi: anon i vlasnik drugog lokala (prijavljen, authenticated) ne mogu izmijeniti, obrisati ni dodati kategorije/proizvode lokala B; podaci ostaju nepromijenjeni. Politike dolaze u F011, pozitivni testovi vlasnika u F012.

## Files changed
supabase/migrations/20261213100000_menu.sql
vitest.config.mts
src/lib/supabase/database.types.ts
tests/unit/AS-058-menu-schema.test.ts
missions/20261212-224210/handoffs/F009-handoff.md

## Commands run
Supabase Management API POST /database/query (migracija, 201)
Provjera relrowsecurity za categories i products = true (201)
Supabase Management API GET /types/typescript (200) -> database.types.ts
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- MCP alati nedostupni; korišten Management API kao u F008 (token nikad ispisan). Isti SQL u supabase/migrations.
- categories: id, venue_id (cascade), name (1-80), position >= 0, image_url, created_at; unique (id, venue_id).
- products: composite FK (category_id, venue_id) -> categories(id, venue_id) on delete cascade; tako proizvod ne može pripadati kategoriji drugog lokala, a brisanje kategorije briše proizvode (funkcionalna odluka #9). price numeric(10,2) CHECK > 0, is_hidden/is_unavailable default false.
- vitest.config.mts: testTimeout/hookTimeout 30 s jer su živi testovi pod punim paralelnim opterećenjem prekoračivali 5 s (AS-062 je pao u punom pokretanju).
- Indeksi: venue_id i (venue_id, position) na categories; venue_id i (category_id, position) na products.
- RLS uključen bez politika; anon revoke; GRANT za service_role i authenticated (kao F008).

## Out-of-scope work needed
- F011: RLS politike (vlasnik/zaposleni svog lokala, anon čitanje javnog menija ako je potrebno).
- F012: pozitivni i cross-venue testovi vlasnika s politikama.
- Broj proizvoda za potvrdu brisanja kategorije (F099) radi aplikacija.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Management API umjesto MCP-a (alati nisu izloženi). Composite FK dodan radi integriteta lokala.

## Notes for the next worker
- Ručna provjera (3 koraka): 1) `npm test`; 2) SQL `select relname, relrowsecurity from pg_class where relname in ('categories','products')` -> true; 3) anon `select * from products` vraća prazno.
- Side-effect: nijedna druga tabela nije mijenjana (testovi to provjeravaju za drugi lokal u cascade testu).
