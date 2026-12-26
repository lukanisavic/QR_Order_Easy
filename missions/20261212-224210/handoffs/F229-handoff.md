# Handoff: F229 — Sitni ostaci M9

## Status
COMPLETE

## Assertions covered
AS-013: PASS — emoji dužina: forma i baza se već slažu (zod 4.6.7 broji znakove kao `char_length`); dodati testovi (offline i živi) koji to čuvaju
AS-035: PASS — e2e: poslije odjave vlasnika i zaposlenog `/panel` i `/osoblje` vode na prijavu (CI e2e zelen)
AS-115: PASS — trka u testu popravljena; dugmad se čekaju do kraja slanja, provjera je ista
AS-122: PASS — porudžbina koja stigne tokom učitavanja spiska ostaje; e2e provjerava oznaku na `window` (CI e2e zelen)
AS-165: PASS — `test` skripta mora imati `--coverage`; otpornija priprema i čišćenje živih testova; pokrivenost 96,21 / 93,19 / 95,54 / 97,27 %
AS-167: PASS — osvježavanja na ekranima osoblja prijavljuju jednom po prekidu

## Files changed
src/components/staff/staff-orders-provider.tsx
src/components/staff/tables-grid.tsx
src/lib/report-failure-client.ts
src/lib/staff/orders.ts
src/lib/staff/requests.ts
eslint.config.mjs
tests/helpers/live-fixtures.ts
tests/helpers/loud-cleanup.ts
tests/e2e/AS-034.spec.ts
tests/e2e/AS-122-AS-123-staff-orders-live.spec.ts
tests/unit/AS-122-AS-167-F229-staff-reload.test.tsx (novi)
tests/unit/AS-013-AS-014-contact-logic.test.ts
tests/unit/AS-016-contact-live.test.ts
tests/unit/AS-079-AS-100-AS-120-F217-guest-screens.test.tsx
tests/unit/AS-165-live-fixtures-helper.test.ts
tests/unit/AS-165.test.tsx

## Commands run
`npm test` podijeljeno preko `node node_modules/vitest/vitest.mjs run`: offline 250 fajlova / 2078 testova `--fileParallelism --maxWorkers=2` (0) i živi serijski 61 fajl prošao, 3 preskočena / 382 testa, 15 preskočeno (0), istovremeno
`... -t "demo lokal postoji" AS-164-demo-venue-live` (0): 1 prošao, 2 preskočena
`... --merge-reports=.vitest/f229/blobs --coverage` (0): 312 fajlova prošlo, 3 preskočena; 2461 test prošao, 17 preskočeno; 96,21 / 93,19 / 95,54 / 97,27 %
`node node_modules/typescript/bin/tsc --noEmit` (0)
`node node_modules/eslint/bin/eslint.js .` (0, bez upozorenja)
novi testovi nad starim `src` (`git stash push -- src`) (1): 6 od 7 novih testova učitavanja i prijave pada (sedmi čuva da se nestala porudžbina i dalje uklanja); emoji testovi prolaze i na starom kodu
`git add <fajlovi po imenu>`, `git commit`, `git push origin main` (0): 630e9af..f8e30c4
GitHub javni REST API na f8e30c4: CI (verify + e2e), Perf (LCP), Deploy smoke success
MCP `execute_sql` (samo čitanje): brojevi i md5 prije i poslije identični (1 lokal, 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova); `server_encoding` = UTF8

## Decisions made
- Nalaz o emoji poruci se ne može ponoviti: zod 4.6.7 za `.min/.max` broji znakove (code points), isto kao `char_length`. Aplikativni kod forme nije mijenjan; dodati su testovi na granicama (poruka, ime, naziv lokala) i živi test (4 emojija odbija i forma i baza, 5 prihvataju obje). Bez migracije.
- Spisak porudžbina: (1) red stigao događajem ili odgovorom akcije tokom učitavanja zadržava se iako ga odgovor nema; učitavanje pokrenuto poslije ga smije ukloniti; (2) odgovor ranije pokrenutog učitavanja se odbacuje ako je noviji već primijenjen. Isto važi za pozive konobara (ista funkcija, ista greška).
- Prijava o neuspjelom osvježavanju (`createOutageReporter`): drugi promašaj zaredom, jednom po prekidu, bez mreže se ne broji, po uzoru na `use-active-order-count.ts`. Kada korisnik sam klikne „Pokušaj ponovo“, prijavljuje se već prvi promašaj (postojeći test `test_AS_122_retry_failure_stays_on_error_and_reports` to traži). Poruka greške se više ne šalje, samo fiksan naslov i naziv greške.
- Priprema i čišćenje: upis koji ima jedan pokušaj sada ima rok 30 s (bilo 10 s). Ponavlja se samo DELETE (REST tabela i brisanje naloga) i samo unutar `loudCleanup`/`collectCleanup`; izvan čišćenja ponašanje je isto, pa se nijedna provjera ne ponavlja. POST, PATCH i rpc se ne ponavljaju nigdje.
- Lintanje: `.vitest/**` je u `globalIgnores`.

## Out-of-scope work needed
- Žive suite koje čiste svojim kodom (npr. `AS-016-contact-live.test.ts`) ne idu kroz `loudCleanup`, pa dobijaju samo duži rok, ne i ponavljanje brisanja.
- U `staff-orders-provider.tsx` neuspjelo pojedinačno čitanje poslije Realtime događaja i dalje šalje po jednu prijavu po događaju (ne na 30 s; postojeći test to traži).
- Atribut `maxLength` u kontakt formi broji UTF-16 jedinice, pa preglednik dozvoljava upola manje emojija nego server (strože je, ne pravi grešku).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: forma nije mijenjana jer se već slaže s bazom (vidi Decisions made).
AUTONOMOUS_DECISION: ručni „Pokušaj ponovo“ prijavljuje odmah, automatsko osvježavanje od drugog promašaja.

## Notes for the next worker
- E2E nije pokretan lokalno (piše u živu bazu); izmijenjeni specovi su prošli u CI-ju na f8e30c4.
- U testovima sa `StaffOrdersProvider` i lažnim satom pozovi `onState("connected")`, inače se poslije 80 s javi i „realtime: orders channel stays down“.
- Spiskovi živih i offline fajlova uzeti su iz F228; dodat je samo novi offline fajl.
