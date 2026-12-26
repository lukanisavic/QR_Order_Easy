# Handoff: F225 — Zaštita i testovi opasnih putanja baze

## Status
COMPLETE

## Assertions covered
AS-024: PASS — 6 testova za `orphan_owner_auth_user_id` i registraciju na lokalnom steku (CI 476d319); na ovom računaru preskočeni (nema Dockera)
AS-057: PASS — katalog test (spisak funkcija i pogleda) na lokalnom steku u CI-ju; isti upit na živoj bazi (MCP) daje isti spisak
AS-060: PASS — anon nema nijednu tabelu ni pogled, sve tabele prijavljenih imaju RLS (CI); živa baza isto (MCP)
AS-141: PASS — destruktivni testovi prolaze u CI-ju na lokalnom steku; prema udaljenoj bazi preskočeni; raspored (samo čitanje) prošao na živoj bazi

## Files changed
tests/helpers/local-stack.ts
tests/helpers/local-psql.ts
tests/unit/AS-024-orphan-owner-local.test.ts
tests/unit/AS-057-AS-060-db-exposure-catalog.test.ts
tests/unit/AS-141-dangerous-db-guards.test.ts
tests/unit/AS-141-retention-live.test.ts
tests/unit/AS-086-table-token-immutable-live.test.ts
tests/unit/AS-066-reorder-rpc-live.test.ts
scripts/ci-supabase-env.sh
scripts/ci-rls-mutation.sh
.github/workflows/ci.yml (samo naziv koraka)

## Commands run
`npm test` podijeljeno preko `node node_modules/vitest/vitest.mjs run`: offline 251 fajl `--fileParallelism --maxWorkers=3` (0) i živi 59 fajlova serijski istovremeno (1), `AS-164-demo-venue-live -t "demo lokal postoji"` (0), `--merge-reports --coverage` (1): 306 fajlova prošlo, 2 pala, 3 preskočena; 2372 testa prošla, 21 preskočen, 0 testova palo na provjeri; pokrivenost 96,01 / 93,08 / 95,17 / 97,03 %
Dva pala fajla (mrežni istek vremena na upisu prema udaljenoj bazi): `AS-131-AS-132-order-advance-live` (čišćenje u afterAll) i `AS-052-admin-global-stats-live` (priprema u hooku, 4 testa preskočena). Ta dva fajla ponovljena jednom, sama: 2 fajla / 7 testova prošlo (0)
`npx tsc --noEmit` (0), `npx eslint src tests scripts` (0)
`bash -n scripts/ci-rls-mutation.sh` (0)
`git push origin main` (0): 476d319
GitHub javni API na 476d319: CI success (verify: npm test, build, mutacije, Sentry privacy; e2e), Deploy smoke success. Perf nije pokrenut (putanje nisu dirane)
MCP `execute_sql` (samo čitanje): katalog, brojevi i md5 prije i poslije

## Decisions made
- Zaštita: `NEXT_PUBLIC_SUPABASE_URL` mora biti localhost/127.0.0.1; udaljena baza za AS-141 samo uz `E2E_ALLOW_LIVE_RETENTION=1`. Kad je postavljen `CI`, fajl baca grešku umjesto preskakanja, pa zelen CI dokazuje da su testovi izvršeni.
- Odbijanje čišćenja za anon/vlasnika je takođe iza zaštite (poziv čišćenja na živoj bazi nije dozvoljen ni kao "očekivano odbijen"). Provjera rasporeda je izdvojena u zaseban blok samo za čitanje i radi i na živoj bazi; provjera da vlasnik ne čita raspored je zaseban test u zaštićenom bloku. Nijedna tvrdnja nije uklonjena.
- Orphan testovi nemaju dozvolu za udaljenu bazu: nalog se "postari" direktnim SQL-om (`auth.users.created_at`) preko psql-a, bez čekanja od minute.
- Katalog test čita Postgres katalog preko psql-a (PostgREST ga ne izlaže; nova migracija bila bi izmjena žive baze). `ci-supabase-env.sh` sada izvozi `SUPABASE_DB_URL` (lokalni stek). U spisku je i oznaka `definer`, pa pada i kad funkcija počne da zaobilazi RLS. Šeme Supabase platforme i funkcije ekstenzija su izuzete; okidači se ne mogu pozvati i ne broje se.
- Dokaz da testovi hvataju kvar: `ci-rls-mutation.sh` u CI-ju (1) briše uslov "nema profil" iz orphan funkcije, (2) dodaje novu javnu funkciju, (3) dodaje pogled nad `orders` za anon; svaki put očekuje da test padne AssertionError-om, vraća stanje i očekuje prolaz. Korak je prošao.
- `F136`/`F143` lokali sada se zovu `test-f136 …` / `test-f143 …`.
- Nijedna stvarna rupa nije nađena: živi spisak je tačno onaj koji test dozvoljava, nema pogleda, anon nema tabela. Bez migracije.

## Out-of-scope work needed
- Živi testovi prema udaljenoj bazi povremeno padaju na isteku od 10 s za upise koji se ne ponavljaju (`tests/helpers/live-fixtures.ts`), naročito kad se offline i živi dio vrte istovremeno. Ovog puta AS-131 i AS-052.
- `.env.example` ne pominje `E2E_ALLOW_LIVE_RETENTION` ni `SUPABASE_DB_URL` (nisu potrebne za običan rad).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: naziv dozvole `E2E_ALLOW_LIVE_RETENTION`, po uzoru na `E2E_ALLOW_LIVE_PURGE`.
AUTONOMOUS_DECISION: katalog test provjerava i tabele (anon nijedna, prijavljeni samo sa RLS-om), malo šire od "funkcije i pogledi".

## Notes for the next worker
- Nova funkcija ili pogled dostupan anon/prijavljenima: dodati ga u `ALLOWED` u `tests/unit/AS-057-AS-060-db-exposure-catalog.test.ts` poslije provjere da ne otkriva tuđe podatke. Test se izvršava samo u CI-ju (lokalno nema Dockera), pa se greška vidi tek tamo.
- Živa baza prije i poslije (broj i md5 identični): 1 lokal, 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova.
- `orphan_owner_auth_user_id` i čišćenje porudžbina nisu pozivani na živoj bazi.
