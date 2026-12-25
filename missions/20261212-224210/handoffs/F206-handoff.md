# Handoff: F206 — Prijava obrađenih infrastrukturnih grešaka u Sentry (FU-E)

## Status
COMPLETE

## Assertions covered
AS-167: PASS — obrađeni kvarovi prijave, `getVenueAccess`, proxy provjere sesije i statistike sada stižu u Sentry, bez ličnih podataka; odjavljen posjetilac, pogrešna lozinka i istekla sesija se ne prijavljuju. Browser na preview-u šalje okruženje „preview“. Dokazano unit testovima i produkcijskim buildom sa lažnim backendom i lažnim Sentry-jem. CI zelen na dcad5b5, produkcija služi dcad5b5.

## Files changed
src/lib/report-failure.ts (novo)
src/lib/auth/login.ts
src/lib/auth/venue-access.server.ts
src/lib/supabase/session.ts
src/lib/stats/fetch.ts
src/lib/stats/owner-load.ts
src/lib/panel/home-summary.ts
src/components/admin/venue-stats-section.tsx
src/lib/sentry.ts
next.config.ts
tests/unit/AS-167-F206-handled-failures.test.tsx (novo)
tests/unit/AS-167.test.ts
tests/privacy/AS-167-sentry-leak.test.ts
missions/20261212-224210/handoffs/F206-handoff.md

## Commands run
`npm test` podijeljeno: 223 offline fajla (`--fileParallelism --maxWorkers=3`) i 61 živi (serijski, u dva dijela), pa `--merge-reports --coverage` (0) — 283 fajla prošla, 1 preskočen; 2103 testa prošla, 2 preskočena; pokrivenost 95,55 / 92,92 / 94,1 / 96,59 %
`npm run test:privacy` (0) — 3/3
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0)
novi unit testovi na starom kodu (`git stash` za `src` i `next.config.ts`; `report-failure.ts` ostao kao neiskorišten fajl) (1) — 16 pada, 47 prolazi
`git push origin main` (0); GitHub REST API na dcad5b5: CI success (verify + e2e), Deploy smoke success, Perf (LCP) success; `/api/version` = dcad5b5
MCP `execute_sql` (samo čitanje): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka

## Decisions made
- Jedan pomoćnik `reportFailure`: fiksan naslov + oznake (naziv, kod, status greške, samo kratke oznake). Poruka i detalji izvorne greške se nikad ne šalju. Prolazi i kroz postojeći F202 scrub. `after(() => Sentry.flush())` da serverless funkcija ne stane prije slanja.
- „Kvar“ za auth = greška bez statusa (mreža), status 0 ili 5xx. 4xx (nema sesije, istekla/opozvana, pogrešna lozinka, 429) se ne prijavljuje. Greške upita baze se prijavljuju uvijek.
- Prijava korisničkim imenom kad baza padne već je išla u Sentry (catch u `loginAction`); dodat samo test.
- Statistika: jedna prijava po učitavanju (`loadOwnerStats`), ne po upitu; `fetch*Stats` uz neuspjeh nosi i kod greške baze.
- Ponašanje za korisnika je isto (iste poruke, isti redirecti); izgled nije mijenjan; bez migracija.
- `next.config.ts` ugrađuje `NEXT_PUBLIC_VERCEL_ENV` iz `VERCEL_ENV`; browser ga koristi za okruženje.
- U privacy testu promijenjeno očekivanje za browser okruženje: „production“ → „preview“ (to je tražena izmjena) i dodat slučaj sa kvarom sesije u proxy-ju.
- Commit trailer je „Claude Sonnet 5.6“ (model koji je radio), a ne „Opus 5.6“ iz zadatka.

## Out-of-scope work needed
- `sentry-delivery` posao u CI-u je i dalje preskočen dok korisnik ne postavi GitHub secrets/variables (opciono po specu).
- Ostala mjesta koja greške čitanja prikazuju samo korisniku a ne prijavljuju (npr. `components/panel/*-section.tsx`, superadmin provjera postojanja lokala na stranicama admina) nisu dio FU-E i nisu pregledana.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: 429 od auth servera se ne prijavljuje (ni kod prijave ni kod sesije).
AUTONOMOUS_DECISION: nema ograničavanja učestalosti prijava u aplikaciji; za vrijeme pada baze/auth-a svaki pogođeni zahtjev šalje jedan događaj (Sentry ima svoje limite).

## Notes for the next worker
- Privacy test sada ima lažnu sesijsku kolačić-vrijednost (`sb-127-auth-token`) i provjerava da prijava iz proxy-ja stvarno stiže iz produkcijskog builda.
- U produkciji nisu slati probni događaji; dostava sa Vercel-a za proxy nije posebno provjerena u Sentry sučelju.
- Lokalni e2e nije pokretan (nema nove UI izmjene); e2e je prošao u CI-u.
