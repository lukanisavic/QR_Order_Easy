# Handoff: F207 — Ne brisati sliku na koju baza možda pokazuje (FU-F)

## Status
COMPLETE

## Assertions covered
AS-067: PASS — slika kategorije se više ne briše kad je odgovor izgubljen ili opšti (browser) ni kad upis u bazu vrati grešku (server); nepovezane slike kategorija čisti server pri sljedećoj potvrdi. Unit, živi test (stvarni Storage i RLS) i e2e AS-067 prolaze.
AS-156: PASS — logo klijent briše samo kad server sigurno odbije sadržaj; serverska greška upisa ostavlja objekat. Unit, živi i e2e testovi prolaze. CI zelen na 84d4a45, produkcija služi 84d4a45.

## Files changed
src/lib/storage/image-cleanup.ts (novo)
src/lib/menu/category-image.ts
src/lib/menu/category-image-client.ts
src/lib/menu/category-gallery.ts
src/lib/menu/image-deps.ts
src/lib/venue/settings.ts
src/lib/venue/logo-client.ts
src/app/panel/podesavanja/actions.ts
tests/unit/AS-067-AS-156-F207-safe-image-delete.test.ts (novo)
tests/unit/AS-067-AS-068-AS-156-category-image-url-live.test.ts
tests/unit/AS-067-category-image-client.test.ts
tests/unit/AS-067-category-image-logic.test.ts
tests/unit/AS-155-venue-settings-logic.test.ts
missions/20261212-224210/handoffs/F207-handoff.md

## Commands run
`npm test` podijeljeno: 225 offline fajlova (`--fileParallelism --maxWorkers=3`) i 60 živih (serijski, u tri dijela), pa `--merge-reports --coverage` (0) — 284 fajla prošla, 1 preskočen; 2118 testova prošlo, 2 preskočena; pokrivenost 95,57 / 92,97 / 94,18 / 96,6 %
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0)
`vitest run AS-067 AS-155 F207` sa starim `src` (`git stash push -- src`) (1) — 16 testova pada (uključujući novi živi test)
`npx playwright test AS-067.spec AS-155-AS-156 --workers=1 --project=desktop-chromium` (0) — 2 prošla
`git push origin main` (0); GitHub REST API na 84d4a45: CI success, Deploy smoke success, Perf (LCP) success; `/api/version` = 84d4a45
MCP `execute_sql` (samo čitanje): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka

## Decisions made
- „Sigurno odbijanje“ = `imageTooLarge`, `imageBadType`, `invalidInput`. Za `generic`, `imageRequired` (server nije uspio preuzeti objekat), `forbidden`, `notFound` i bačen poziv browser ne briše ništa.
- Server (kategorija i logo): greška upisa više ne briše objekat, jer upis možda još traje; to radi čišćenje. Kod „0 redova“ i lošeg sadržaja briše se samo ako baza ne pokazuje na tu putanju. Kod kategorije ranije nije bilo nikakve takve provjere.
- Slike kategorija imaju isto čišćenje kao logo (zajednički `image-cleanup.ts`): samo naš oblik imena u folderu lokala, starije od 10 min, nijedna kategorija ne pokazuje na njih. Čišćenje se prekida ako lista putanja iz baze nije potpuna, ne može se pročitati ili je prazna (tada redove vjerovatno ne vidimo).
- `currentUrl` za kategoriju sada baca grešku umjesto da vrati null; galerija i potvrda to hvataju, prijavljuju i nastavljaju kao ranije.
- Greške čišćenja logoa i slika kategorija idu kroz `reportFailure` (F206); greška brisanja logoa ranije se gutala.
- Promijenjena očekivanja u postojećim testovima: brisanje poslije bačene potvrde (test koji FU-F traži zamijeniti) i test „db_failure_cleans_up_uploaded_object“ (preimenovan; sada traži da greška upisa ne briše, a „0 redova“ briše). U logic testu kategorije lažni `currentUrl` poslije upisa vraća novu putanju (tvrdnja ista).
- Izgled nije mijenjan; bez migracija.

## Out-of-scope work needed
- Poslije izgubljenog odgovora vlasnik slike kategorije vidi grešku iako je slika možda sačuvana; pregled se osvježi tek ponovnim učitavanjem stranice (logo klijent to provjerava čitanjem iz baze, kategorija ne).
- Čišćenje se pokreće samo pri uspješnoj potvrdi otpremanja; lokal koji više ništa ne otpremi zadržava siroče (bezopasno, zauzima prostor). Lista logoa gleda najviše 100 objekata, kategorija 1000.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: `forbidden` i `notFound` se ne računaju kao odbijanje sadržaja, pa browser ne briše (siroče čisti server).
AUTONOMOUS_DECISION: serversko ne-brisanje kod greške upisa primijenjeno i na logo, iako FU-F izričito pominje klijente (naslov: ne brisati sliku na koju baza možda pokazuje).

## Notes for the next worker
- Živi test čišćenja pomjera `deps.now` sat unaprijed; svoje objekte briše u `afterAll`.
- E2E AS-067 i AS-155-AS-156 ovaj put nisu prepisali screenshot-ove.
- Na kraju u bazi: samo Caffe Bar Demo, 3 naloga, 3 profila, 0 fajlova, 0 poruka. Demo lokal nisam dirao.
