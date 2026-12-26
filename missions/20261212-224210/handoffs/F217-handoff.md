# Handoff: F217 — Meni gosta: spisak, korpa, Moje, Konobar, Plati

## Status
COMPLETE

Kod bf80287 je na main i na produkciji (`/api/version` = bf80287).

## Assertions covered
AS-100: PASS — uokviren spisak bez slika: naziv, opis, cijena, Dodaj; bez opisa red je niži (unit F217, e2e AS-100).
AS-102: PASS — Dodaj odmah mijenja brojač; poslije dodavanja u redu stoji izbor količine (unit, e2e).
AS-103: PASS — količina u spisku i u korpi, gornja granica 20.
AS-104: PASS — „Ukloni“ u korpi; „−“ na 1 uklanja stavku.
AS-105: PASS — napomena po stavci, 200 znakova, brojač.
AS-106: PASS — stavke, količine, napomene, „Ukupno“, naziv stola.
AS-107: PASS — korpa i količine u spisku prežive osvježavanje.
AS-108: PASS — prazna korpa nema slanje, nudi „Nazad na meni“.
AS-109: PASS — potvrda s brojem, korpa prazna.
AS-110: PASS — poslije slanja red opet nudi Dodaj.
AS-111: PASS — status tekstom i trakom koraka, poruka o zastarjelom statusu (unit, e2e).
AS-112: PASS — „Odbijeno“ i razlog; bez trake koraka.
AS-113: PASS — samo porudžbine ovog uređaja; prazno stanje (e2e AS-110/113).
AS-114: PASS — poziv konobara, potvrda s nazivom stola, pauza 60 s, greška.
AS-115: PASS — kartica/keš, poslato stanje, pauza, greška.
AS-118: PASS — nema polja za plaćanje ni iznosa na ekranu Plati (ni AS-190).
AS-120: PASS — nedostupan proizvod se imenuje i ostaje u korpi.
AS-079: PASS — „Nije dostupno“ u isprekidanom okviru umjesto dugmeta.
AS-202: PASS — zajedničko zaglavlje s dugmetom za povratak; vraća u istu kategoriju.
AS-203: PASS — sve cjeline iz donje trake, broj stavki na Korpi.

## Files changed
src/components/guest/{heading,stepper,ui}.tsx (novo)
src/lib/guest/table-text.ts (novo)
src/components/guest/{category-grid,decor,header,my-orders,panel,product-list,service-buttons}.tsx
src/components/guest/cart/guest-menu-cart.tsx
src/app/m/[token]/page.tsx
src/app/globals.css
messages/sr.json, messages/en.json
tests/unit/AS-079-AS-100-AS-120-F217-guest-screens.test.tsx (novo)
missions/20261212-224210/handoffs/evidence/F217-*.png

## Commands run
`npm test` podijeljeno (vitest): offline (`--fileParallelism --maxWorkers=3`, živi izuzeti) 240 fajlova / 1939 testova (0); 60 živih serijski (`--no-file-parallelism`) 59 prošlo, 1 preskočen, 347 testova (0); `--merge-reports --coverage` (0): 299 fajlova prošlo, 1 preskočen, 2286 testova prošlo, 2 preskočena; pokrivenost 95,94 / 93,16 / 95,07 / 96,93 %
`npm run lint` (0; 4 upozorenja iz generisanih `.vitest` izvještaja), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test guest AS-172 AS-048 AS-166 AS-205 AS-122-AS-123 AS-125 AS-133 --workers=1 --project=desktop-chromium --project=pixel-7` na `next start -p 3217`: 78 prošlo, 9 palo (server je radio nad `.next` koji je test paket u međuvremenu ponovo izgradio); poslije nove izgradnje i restarta svih 9 prošlo (28/28 i 6/6) (0)
Skripta sa snimcima (375/768/1280/320, svijetla i tamna boja, tastatura, greške) lokalno i na produkciji: bez nalaza (dodirne mete >= 44 px, bez vodoravnog skrola, bez grešaka na strani)
`npx playwright test -c playwright.perf.config.ts -g lcp_under` lokalno: 5/7, u dva slučaja prva hladna slika kategorije 3898 i 3962 ms (LCP ispod 3000); ta dva ponovljena: 2/2, 2527–2684 ms (0)
isto na produkciji (`PLAYWRIGHT_BASE_URL`): 7/7 (0); hladni LCP 1576–2320 ms, hladna prva slika 2538–2648 ms; prag i usporenje nisu mijenjani
`git push origin main` (0): bf80287; GitHub javni API: CI (verify + e2e), Perf (LCP) i Deploy smoke za bf80287 — sva tri success
MCP `execute_sql` (samo čitanje): 3 lokala (demo + dva ranija ostatka), 3 naloga, 3 profila, 2 porudžbine, 6 zahtjeva, 0 fajlova, 0 poruka

## Decisions made
- Zaglavlje pet ekrana je jedna komponenta (`GuestHeading`): okruglo dugme nazad lijevo, naslov velikim slovima. Dugme „Zatvori“ u Korpi i Moje zamijenjeno njime (isti data-testid i pristupačno ime „Zatvori“); Konobar i Plati su ga dobili.
- Na ekranima s naslovom nema gornjih ukrasa (ni listova ni mrlja); početni ekran ih zadržava. Donja mrlja ostaje.
- Kolona dugmeta u spisku je 104 px (dizajn: 88 i koraci od 30 px), da „−“ i „+“ budu 44 px i da se red ne pomjera poslije „Dodaj“. Ispod 360 px cijena ide ispod naziva.
- „+“ u spisku nosi data-testid `product-add` (ista radnja), pa postojeći testovi nisu mijenjani.
- Korpa zadržava napomenu po stavci uz napomenu porudžbine i dugme „Ukloni“ (dizajn ima samo jedno polje). Cijela duga napomena ispisuje se ispod polja, kratka samo čitaču ekrana.
- Moje: broj porudžbine, status, vrijeme (Europe/Podgorica), stavke, ukupno i traka od 4 koraka („Spremno“ stoji na trećem).
- Konobar: dok traje pauza potvrda „Konobar je pozvan ✓“ ne vidi se dva puta (ostaje čitaču ekrana; dugme je pokazuje).
- Plati: ako potvrda istekne dok je gost na ekranu, izbor se vraća (ranije bi ostao prazan ekran). Tokom pauze nema pitanja iznad potvrde.
- Enter na tastaturi telefona zatvara tastaturu; polja su 16 px (bez zumiranja na iOS-u).
- Nijedan postojeći test nije mijenjan.

## Out-of-scope work needed
- Prva hladna slika kategorije lokalno jednom 3,9 s (optimizator slika tek pokrenutog servera); F209 (zagrijavanje slika) to pokriva.
- Test paket ponovo gradi `.next` (prerender provjera): ne pokretati ga uz server nad istim folderom.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: širina kolone dugmeta 104 px umjesto 88 zbog dodirnih meta od 44 px.
AUTONOMOUS_DECISION: gornji ukras uklonjen na unutrašnjim ekranima (odobreni ekran ga ima iza dugmeta nazad, a zadatak traži da ne prelazi preko naslova).
AUTONOMOUS_DECISION: tekst „Nije dostupno“ i „Pošalji porudžbinu“ ostaju kakvi su bili.

## Notes for the next worker
- Zajedničke klase ekrana gosta su u `components/guest/ui.tsx` (CARD, PRIMARY, SECONDARY, INPUT, PanelIcon).
- Test skripta za snimke bila je privremena (`.vitest/f217`, obrisana); pravila i čisti sopstveni test lokal u `finally`.
- Dva ranija test lokala (0d5c1324…, b3d52780…) i dalje čekaju potvrdu korisnika; nisu dirani. Caffe Bar Demo nije diran.
