# Handoff: F208 — Sigurnost skripti i higijena testova (M9 scrutiny 2. prolaz, FU-G)

## Status
COMPLETE

## Assertions covered
AS-013: PASS — novi test: `submitContact` bez ubrizganog pošiljaoca šalje preko podrazumijevanog (lažni Resend, mreža zatvorena). Test pokrivenosti: na starom kodu prolazi; pada kad se podrazumijevani pošiljalac zamijeni praznom funkcijom (provjereno).
AS-041: PASS — novi test: `?page=` i `?q=` sa /admin stižu do liste. Na starom kodu prolazi; pada kad stranica uvijek šalje page=1 (provjereno).
AS-057: PASS — `ci-rls-mutation.sh` traži i lokalni `NEXT_PUBLIC_SUPABASE_URL`; `--venues` odbija lokal bez vlasnika čiji naziv ne liči na test. Novi testovi padaju na starom kodu. CI mutacijski korak prošao.
AS-062: PASS — e2e superadmin ima nasumičnu lozinku, neuspjelo čišćenje obara test (novi test pada na starom kodu); `AS-062-schema` sada prijavljuje grešku baze pri pravljenju lokala.
AS-161: PASS — uspješna promjena lozinke uz neuspjelo odjavljivanje ostalih sesija javlja se posebnom porukom i ide u Sentry; unit, action i UI testovi padaju na starom kodu. e2e AS-161 prošao u CI-u.
AS-185: PASS — `waitFor` i `findByTestId` u `AS-185-logo-notice` imaju rok 15 s (tvrdnje iste); fajl prošao u punom pokretanju.

## Files changed
.github/workflows/ci.yml
.github/workflows/perf.yml
messages/en.json
messages/sr.json
scripts/ci-playwright-install.sh
scripts/ci-playwright-install.test.mjs
scripts/ci-rls-mutation.sh
scripts/cleanup-core.mjs
src/app/nalog/actions.ts
src/app/nalog/password-form.tsx
src/lib/auth/change-password.ts
tests/e2e/AS-034, 037, 040, 041, 043, 046, 048, 050, 053, 054, 162 (.spec.ts)
tests/helpers/e2e-accounts.ts (novo)
tests/helpers/guest-e2e.ts
tests/unit/AS-013-F208-default-sender.test.ts (novo)
tests/unit/AS-041-F208-admin-page-param.test.tsx (novo)
tests/unit/AS-062-F208-e2e-superadmin.test.ts (novo)
tests/unit/AS-062-schema.test.ts
tests/unit/AS-161-change-password-action.test.ts
tests/unit/AS-161-change-password-ui.test.tsx
tests/unit/AS-161-change-password.test.ts
tests/unit/AS-161-ci-rls-mutation-host-guard.test.ts
tests/unit/AS-165-cleanup-script.test.ts
tests/unit/AS-185-logo-notice.test.tsx
missions/20261212-224210/handoffs/F208-handoff.md

## Commands run
`npm test` podijeljeno: 229 offline fajlova (`--fileParallelism --maxWorkers=3`) i 59 živih (serijski, tri dijela), pa `--merge-reports --coverage` (0) — 287 fajlova prošlo, 1 preskočen; 2144 testa prošlo, 2 preskočena; pokrivenost 95,59 / 93,02 / 94,18 / 96,6 %. U prvom prolazu pala su po jednom `beforeAll` u F155 i AS-172 živim testovima (upis u bazu vratio prazno); oba dijela ponovljena i prošla.
isti novi testovi sa starim `src`, `messages`, skriptama i e2e fajlovima (`git stash`) (1) — 15 vitest i 3 node testa padaju
`node --test scripts/ci-playwright-install.test.mjs` (0) — 7/7
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0)
`git push origin main` (0); GitHub REST API na 99c0bef: CI success, Deploy smoke success, Perf (LCP) success; `/api/version` = 99c0bef
MCP `execute_sql` (samo čitanje): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka

## Decisions made
- Mutacijska skripta: `NEXT_PUBLIC_SUPABASE_URL` mora biti postavljen, http(s) i host tačno 127.0.0.1/localhost; nepostavljen se odbija jer bi ga vitest uzeo iz `.env`. Testovi zaštite koriste prazan radni folder, lažne ključeve i zamjene za `psql`/`npx`; skripta nikad nije pokrenuta protiv `.env` baze. `--venues` čišćenje nije pokretano, samo testirano lažnom bazom.
- „Liči na test“ za lokal bez vlasnika: postojeće pravilo naziva, ali bez slova odmah iza „test“ („Testo Pizza“ se odbija).
- Playwright instalacija radi kao root ispod `timeout`-a (Playwright tada ne pravi ugniježdeni sudo, pa prekid stvarno gasi apt), čeka dpkg zaključavanje, vraća vlasništvo nad preglednicima; i `apt-get update` je pod istim sudo. Limit koraka 22 -> 25 min (i u `perf.yml`) zbog čekanja.
- `changePassword` vraća `{ ok: true, sessionsKept: true }` (i kad poziv baci grešku); Sentry dobija samo fiksnu poruku i oznake greške.
- Nasumična lozinka i glasno čišćenje uvedeni u sve specifikacije koje prave superadmina (ne samo AS-034), i u `Fixture` iz `guest-e2e.ts`. `expect.soft` da greška čišćenja ne sakrije grešku testa.
- Jedina vidljiva promjena: nova poruka (sr/en).

## Out-of-scope work needed
- E2E specifikacije bez superadmina (npr. AS-039, 063, 066-072, 082, 085, 092, 140, 182) i dalje koriste lozinku `Lozinka-123` i tiho čiste; lokalna pokretanja idu na produkciju. Mogu preći na `randomPassword` / `cleanupAccounts`.
- Živi testovi: `beforeAll` koraci (F155, AS-172 i slični) čitaju `.data!` bez provjere greške, pa mrežni prekid daje „Cannot read properties of null“ bez razloga.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: e2e nisam pokretao lokalno (pisali bi u produkciju); izmijenjene specifikacije provjerene su CI e2e poslom na lokalnom steku.
AUTONOMOUS_DECISION: poruka o neuspjelom odjavljivanju je običan toast (kao uspjeh), bez promjene izgleda.

## Notes for the next worker
- Podjela testova: živi = fajlovi sa `nextEnv|loadEnvConfig|liveOpts|live-env`; offline dio traje oko 9 min, pa ga pokretati u pozadini.
- Nijedna provjera dozvola nije odbila radnju. Demo lokal nisam dirao; nema novih screenshot-ova u `handoffs/evidence`.
