# Handoff: F163 — Pouzdano lokalno puštanje svih testova

## Status
COMPLETE

## Assertions covered
AS-165: PASS — pokrivenost nakon izmjena: linije 95,66%, grane 91,21%, funkcije 93,49% (prag 90); 3 uzastopna puna `npm test` bez pada; novi testovi test_AS_165_* (10) prolaze.

## Files changed
tests/helpers/live-fixtures.ts (novo)
tests/helpers/live-global-setup.ts (novo)
tests/helpers/retry.ts (export networkMessage)
tests/unit/AS-165-live-fixtures-helper.test.ts (novo, 10 testova)
scripts/report-stale-test-data.mjs (novo; samo prijavljuje, ne briše)
vitest.config.mts (globalSetup; testTimeout/hookTimeout 30 s -> 60 s)
34 živih test fajlova u tests/unit (opts = liveOpts, uniqueSuffix() umjesto Date.now().toString(36))
tests/unit/AS-114-AS-115-service-buttons.test.tsx, tests/unit/AS-174-AS-175-order-note-form.test.tsx (čekanje toBeEnabled prije drugog klika)

## Commands run
`npm test` početno stanje (1 pad: AS-057, ECONNRESET usred provjere; 578 s) (exit 0 prema ljusci zbog pipe-a, 1 pad)
`npm test` probna pokretanja tokom rada: 3 pokretanja, svako sa 1-2 pada (AS-180 hook zaglavljen 60 s, AS-114 UI, AS-174 UI, AS-182 timeout, moj tek napisan AS-165 test) -> uzroci ispod, ispravljeno
`npm test` KONAČNO pokretanje 1: 170 fajlova / 1289 testova prošlo, 539 s, grane 91,21% (0)
`npm test` KONAČNO pokretanje 2: 170 / 1289 prošlo, 541 s (0)
`npm test` KONAČNO pokretanje 3: 170 / 1289 prošlo, 542 s (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`node scripts/report-stale-test-data.mjs 60` (0) — 43 stara lokala, 24 stara korisnika (prije mog rada; nisu brisani)
git push origin main (8d243ac) (0); CI run 50790277253: job e2e success, job verify success
Supabase MCP: mcp__supabase__execute_sql (samo čitanje) — provjera novih lokala/korisnika/profila od 09:54 UTC

## Decisions made
- Uzroci pada (dokazani u logovima): (1) mrežni prekid (fetch failed / ECONNRESET) usred poziva koji NIJE bio omotan retryNet (npr. AS-057, provjere i setup u ~15 fajlova); (2) zaglavljen zahtjev bez greške (AS-180 hook 60 s) — nije bilo roka po zahtjevu; (3) retryNet oko createUser: ako je prvi pokušaj obrađen na serveru a odgovor izgubljen, ponovni daje „user already registered“ (F096 AS-030/AS-079) i korisnik ostaje bez zapisa u userIds (ostatak u bazi); (4) UI testovi koji drugi put kliknu dugme dok je tranzicija prvog još u toku (dugme onemogućeno, klik se gubi) — AS-114 i AS-174; (5) AS-182 ima 4 iteracije × ~6 mrežnih poziva pod 30 s.
- Rješenje na nivou transporta: `liveOpts` daje svakom Supabase klijentu fetch koji ponavlja SAMO zahtjeve bez odgovora (mrežne greške, rok 15 s po pokušaju, 502/503/504); provjere (assert) se nikad ne ponavljaju, aplikativne greške 4xx/500 se vraćaju odmah. Za createUser: ako se pokušaj ponavlja poslije mrežne greške i dođe 422, korisnik se pronađe po e-mailu i vrati kao uspjeh.
- `uniqueSuffix()` = vrijeme (base36) + oznaka pokretanja (3 znaka) + brojač; oznaka dolazi iz globalSetup-a.
- globalTeardown briše SAMO redove (lokale i korisnike) čiji naziv/e-mail sadrži oznaku OVOG pokretanja — radi i kad test padne prije svog afterAll. Ne dira starije ostatke (to je F124) niti tuđa pokretanja (CI ima drugu oznaku). Ne pokriva ubijeno pokretanje; za to služi skripta za prijavu.
- Jedan prefiks za sve (iz specifikacije) nije uveden: postojeća imena (test-f046, F061, ...) ostala, jer se ostaci prepoznaju po oznaci pokretanja, ne po prefiksu; skripta za prijavu koristi širi obrazac imena.
- Timeout podignut na 60 s tek poslije otklanjanja uzroka, jer AS-182 legitimno pravi mnogo mrežnih poziva.
- Nijedan test nije isključen niti mu je izmijenjena provjera.

## Out-of-scope work needed
- F124: 43 stara test lokala i 24 stara korisnika u živoj bazi (spisak se dobija sa `node scripts/report-stale-test-data.mjs 0`; obrazac je širi od F124 popisa pa treba provjeriti da među njima nema pravog lokala prije brisanja).
- Moguće ista klik-dok-tranzicija mana u drugim UI testovima (skeniranjem nađeno AS-108 robustness UI, AS-129/131 accept/advance ponovljeni klikovi); ovdje ispravljena samo dva koja su stvarno pala.
- Pokretanje je sporo kad računar radi još nešto (jedno pokretanje 850–1170 s naspram 540 s); jsdom okruženje se pravi 169 puta (~25% vremena) — `isolate` optimizacija nije rađena.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Retry na nivou fetch-a (svi klijenti, i anon) umjesto izmjene svakog poziva; ponavlja se samo transport, nikad provjera.
AUTONOMOUS_DECISION: Timeout 30 s -> 60 s globalno (vitest ne dopušta različit po fajlu bez projekata).

## Notes for the next worker
- Novi živi test: `import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures"`, `createClient(url, key, liveOpts)`, suffix za sva imena/e-mailove; globalTeardown će počistiti ostatke ovog pokretanja.
- Živa baza poslije svih mojih pokretanja (3 završena puna + 3 probna + CI): 0 novih lokala, 0 novih korisnika, 0 novih profila od 09:54 UTC (provjereno MCP-om prije i poslije CI-ja).
- Puna pokretanja trajala 539/541/542 s; ukupno 1289 testova u 170 fajlova.
