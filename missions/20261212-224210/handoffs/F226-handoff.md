# Handoff: F226 — Prijava svih obrađenih kvarova u Sentry (M9 scrutiny 3. prolaz, FU-1)

## Status
COMPLETE

## Assertions covered
AS-167: PASS — sva mjesta iz nalaza 1 i srodna prijavljuju kvar; kvar baze, auth-a i Storage-a daje opštu grešku; prijave nose samo fiksan naslov i naziv/kod/status greške. Dokazano testovima po putanji (40 od 54 nova testa pada na starom kodu), privacy testom nad produkcijskim buildom i CI-jem na 0d6ab3d.

## Files changed
src/lib/report-failure-client.ts (novo)
src/lib/report-failure.ts
src/components/panel/{categories-section,products-section,tables-section,staff-section,venue-settings-section,trial-banner,home-title,qr-pdf-section,qr-pdf-export,table-qr,use-active-order-count,venue-settings-form,categories-manager,products-manager,tables-manager,staff-list}
src/components/admin/{venue-menu-section,global-stats,contact-message-actions,venue-actions,venue-plan-actions}.tsx
src/components/staff/staff-orders-provider.tsx
src/app/admin/lokali/[id]/lozinka/{page.tsx,reset-password-form.tsx}
src/app/admin/lokali/[id]/meni/{actions.ts,image-actions.ts}
src/app/panel/{kategorije/actions.ts,kategorije/image-action.ts,proizvodi/actions.ts,podesavanja/actions.ts}
src/app/{nalog,osoblje}/actions.ts
src/lib/auth/{change-password,register-owner,staff}.ts
src/lib/menu/{category-image-client,image-deps,products}.ts
src/lib/venue/{logo-client,settings}.ts
src/lib/staff/{order-actions,request-actions}.ts
src/lib/storage/image-cleanup.ts
messages/sr.json, messages/en.json (jedan ključ: AdminResetPassword.loadError)
tests/unit/AS-167-F226-handled-failures.test.tsx (novo)
tests/unit/AS-167-F226-report-scan.test.ts (novo)
tests/unit/AS-024-register-owner-mocked.test.ts
tests/unit/AS-143-staff-logic.test.ts
missions/20261212-224210/handoffs/F226-handoff.md

## Commands run
`npm test` podijeljeno preko `node node_modules/vitest/vitest.mjs run`: offline 249 fajlova `--fileParallelism --maxWorkers=2` i živi serijski istovremeno. Prvo pokretanje: živi 60 prošlo, 3 preskočena (354 testa, 15 preskočeno) (0); offline 246 prošlo, 3 pala (1) — tri stara testa koja su tražila staro ponašanje (vidi Decisions)
poslije izmjene: offline ponovo, 249 fajlova / 2075 testova (0)
`AS-164-demo-venue-live -t "demo lokal postoji"` (0): 1 prošao, 2 preskočena
`--merge-reports --coverage` (0): 310 fajlova prošlo, 3 preskočena; 2430 testova prošlo, 17 preskočeno; pokrivenost 96,02 / 93,12 / 95,39 / 97,11 %. Živi dio izvještaja je iz prvog pokretanja, prije posljednje izmjene (provjera kvara Storage preuzimanja i ažurirani testovi)
`npx tsc --noEmit` (0), `npx eslint src tests scripts` (0)
`npm run test:privacy` (0): 4/4
novi testovi na starom `src` i `messages` (`git stash`) (1): 40 pada, 14 prolazi
`git push origin main` (0): 0d6ab3d
GitHub javni REST API na 0d6ab3d: CI success, Deploy smoke success, Perf (LCP) success; `/api/version` = 0d6ab3d
MCP `execute_sql` (samo čitanje), prije i poslije: 1 lokal, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 6 zahtjeva, 3 profila, 3 naloga, 0 fajlova, 0 poruka (isto)

## Decisions made
- Dva ulaza: `report-failure-client.ts` (browser, bez `next/server`) i `report-failure.ts` (server, isti događaj + flush). Uređaj bez mreže (`navigator.onLine === false`) ne prijavljuje.
- Ne prijavljuje se: pogrešna lozinka, 429, ista ili slaba lozinka, ime ili email stvarno zauzet, 403/RLS odbijanje pri otpremanju (poruka „zabranjeno“), nepostojeći fajl u Storage-u (4xx).
- Realtime: jedna prijava po prekidu, tek poslije 60 s neprekidno prekinutog kanala dok je tab vidljiv, uređaj na mreži i korisnik prijavljen.
- Broj aktivnih porudžbina (bočna traka): prijava tek na drugi uzastopni promašaj, jednom po prekidu.
- Klijentski `catch` oko poziva server akcija u panelu i adminu sada prijavljuje. Gost je namjerno izostavljen: telefon bez mreže je očekivan, a server strana gosta već prijavljuje.
- Poruka umjesto pogrešne: provjera kategorije proizvoda (ranije „nije pronađeno“), pretraga siročeta i neuspjelo brisanje siročeta (ranije „zauzeto“), nepročitan zahtjev poslije „riješeno“ (ranije „nije pronađeno“), kvar preuzimanja slike ili loga (ranije „slika nije poslata“), kvar `getUser` pri promjeni lozinke (ranije „zabranjeno“), superadminova strana za lozinku kad padne upit vlasnika (ranije „nema vlasnika“; sada poruka o grešci).
- Izmijenjena dva stara testa (`test_AS_024_orphan_lookup_error...`, `test_AS_144_...unhealable_orphan...`): tražila su „zauzeto“ kod kvara, što definicija gotovog ovog zadatka izričito mijenja. I dalje provjeravaju tačan rezultat, a slučaj stvarno zauzetog imena ostaje. Nijedna tvrdnja iz ugovora nije mijenjana.
- Čuvar (`AS-167-F226-report-scan`): parsira serverske komponente i pada ako se upit provjeri bez prijave ili se uopšte ne provjeri; drugi test pada ako klijentski `catch` van gosta pretvori kvar u opštu grešku bez prijave.

## Out-of-scope work needed
- Server akcije i dalje koriste `Sentry.captureException` / `captureMessage` (kvar se prijavljuje, ali bez koda baze i bez izričitog flush-a). Mogu se prevesti na `reportFailure`.
- Ekrani osoblja šalju `captureException` pri svakom neuspjelom osvježavanju (na 30 s); to postoji od ranije i nije dirano. Ograničiti na jednu prijavu po prekidu ako se u Sentry-ju pokaže gomilanje.
- Kad upit za redni broj (`position`) padne, stavka se i dalje dodaje sa brojem 1; sada se prijavljuje.
- `sentry-delivery` u CI-u i dalje čeka GitHub secrets/variable od korisnika.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: pragovi 60 s (realtime) i dva uzastopna promašaja (broj porudžbina).
AUTONOMOUS_DECISION: neuspjelo brisanje siročeta daje opštu grešku, ne „zauzeto“.
AUTONOMOUS_DECISION: provjera kategorije proizvoda pri kvaru daje dva događaja (`reportFailure` s kodom i postojeći `captureMessage` akcije).

## Notes for the next worker
- Modul koji uvozi i browser ne smije uvoziti `@/lib/report-failure` (povlači `next/server`); koristiti `report-failure-client` ili `reportError` zavisnost.
- Kanal koji se stalno spaja i odmah puca ne dostiže 60 s neprekidnog prekida pa se ovim ne prijavljuje.
- Realtime i QR prijave provjerene su testovima u jsdom-u, ne u stvarnom pregledniku sa Sentry-jem.
- Živi testovi: lista je `grep -lE "loadEnvConfig|live-fixtures|@next/env" tests/unit`, bez `AS-164-demo-venue-live` (pokreće se posebno sa `-t`).
