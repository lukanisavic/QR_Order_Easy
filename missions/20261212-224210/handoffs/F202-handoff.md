# Handoff: F202 — Sentry bez lozinki i ličnih podataka (FU-A)

## Status
COMPLETE

## Assertions covered
AS-167: PASS — greške se i dalje šalju (stack trace, ruta, okruženje), bez tijela zahtjeva, kolačića, IP-a i podataka iz forme; dokazano produkcijskim buildom sa lažnim Sentry-jem, unit testovima i provjerom produkcijskog browser bundle-a.

## Files changed
src/lib/sentry.ts
src/lib/sentry-scrub.ts
sentry.server.config.ts
sentry.edge.config.ts
src/instrumentation-client.ts
tests/unit/AS-167-F202-scrub.test.ts
tests/unit/AS-167.test.ts
tests/unit/AS-035-F192-redirect-not-logged.test.ts
tests/privacy/AS-167-sentry-leak.test.ts
vitest.privacy.config.mts
package.json
.github/workflows/ci.yml

## Commands run
`npm run test:privacy` na starom kodu (1): leak test pada, procurile vrijednosti uključuju USERNAME i EMAIL (ukupno 6 od 7 tajni)
`npm run test:privacy` na novom kodu (0): 2/2
offline test fajlovi, `--fileParallelism --maxWorkers=3`, blob (0): 218 fajlova, 1682 testa
live test fajlovi, serijski, blob (0): 60 fajlova prošlo, 1 preskočen; 362 testa, 2 preskočena
`npx vitest --merge-reports=.vitest-reports --coverage` (0): 278 fajlova, 2044 testa; statements 95.49, branches 92.91, functions 93.97, lines 96.49
`npm test` = gornja tri koraka (ista konfiguracija i pragovi)
`npm run lint` (0)
`npm run typecheck` (0)
`git push origin main` (0): f12dbcc (kod)
GitHub CI na f12dbcc: verify (uključujući korak Sentry privacy) success, e2e success, Deploy smoke success
`GET /api/version` na produkciji: f12dbccfe4108be495ce6b2c354084cfcb07ca55
Supabase MCP `execute_sql` (samo čitanje): lokali = "Caffe Bar Demo", 3 naloga, 0 kontakt poruka

## Decisions made
- Uzrok: `sendDefaultPii` u `@sentry/nextjs` 11.27 ne postoji; bez `dataCollection` sve je uključeno. Sada je svaka kategorija isključena, uz `satisfies ExhaustiveDataCollection` (typecheck pada ako nova verzija doda kategoriju). Izvor: instalirani tipovi i https://docs.sentry.io/platforms/javascript/configuration/options/#dataCollection (2026-12-25).
- Druga linija odbrane (`sentry-scrub.ts`): `beforeSend`, `beforeSendSpan`, `beforeBreadcrumb` brišu tijelo, kolačiće, IP, `user`, zaglavlja osim user-agent/content-type/accept-language, query stringove, emailove, `Key (..)=(..)` i `details` iz Postgres grešaka, lokalne varijable iz steka, argumente console breadcrumbs i QR token iz `/m/<token>`.
- `beforeSendTransaction` NIJE dodan, iako ga FU-A pominje: u SDK 11 (podrazumijevani `traceLifecycle: 'stream'`) se ne poziva, dakle bila bi to nova mrtva opcija. Njegov posao radi `beforeSendSpan`; test provjerava da su spanovi stvarno poslani i čisti.
- Curenje nije bilo samo tijelo zahtjeva: Supabase upit nosi korisničko ime u adresi (`?username=eq.`), što ulazi u spanove i breadcrumbs.
- Test sa produkcijskim buildom je odvojen (`npm run test:privacy`, zadnji korak CI job-a verify), jer traje oko 1 min i piše u `.next`. Svi ključevi iz `.env.example` se prazne ili lažiraju; ništa ne ide na produkcijsku bazu ni pravi Sentry.
- Dva stara testa su prilagođena (očekivali su mrtvu opciju odnosno tekst `beforeSend: dropControlFlowEvent`); F192 test sada provjerava i ponašanje.
- Produkcija provjerena bez slanja: na živoj `/prijava` svi zahtjevi ka Sentry-ju su presretnuti; 3 envelope-a, greška prisutna, `environment: production`, `infer_ip: never`, bez lažnog kolačića, query-ja, lozinke i emaila. Server strana na Vercelu nije posmatrana (isti kod i opcije, dokazano lokalnim produkcijskim buildom).

## Out-of-scope work needed
- Korisnik (ima pristup Sentry-ju): pretražiti stare događaje sa `/prijava`, `/registracija`, `/nalog` i admin stranice za lozinku po `request.data`, obrisati ih i promijeniti svaku izloženu lozinku. Kod ne briše ono što je već poslano.
- Opciono u Sentry projektu uključiti "Prevent Storing of IP Addresses" (postavka na strani Sentry-ja).
- FU-E: prijavljivanje obrađenih grešaka; browser događaji na preview-u imaju okruženje `production` jer browser ne vidi `VERCEL_ENV`.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: uz FU-A se uklanjaju i emailovi iz naslova grešaka i QR token iz putanja.
AUTONOMOUS_DECISION: forme `/nalog` i admin lozinke nisu posebno vožene u build testu (traže prijavu); koriste isti mehanizam slanja.

## Notes for the next worker
- Imena i telefoni u slobodnom tekstu poruke greške se ne prepoznaju; ne stavljati ih u poruke izuzetaka.
- Novi `Sentry.init` mora ići preko `getSentryOptions()` i ne smije pregaziti `beforeSend`.
- `npx vitest run <219 fajlova>` na Windowsu pada sa "command line is too long"; pozvati `node node_modules/vitest/vitest.mjs`.
- Lokalni `.next` je poslije `test:privacy` build sa lažnim ključevima; prije lokalnog `npm run start` ponovo `npm run build`.
