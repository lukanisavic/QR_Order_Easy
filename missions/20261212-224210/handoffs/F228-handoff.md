# Handoff: F228 — Rezerva brzine za oštre ekrane i detaljne slike (M9 scrutiny 3. prolaz, FU-5)

## Status
PARTIAL

Kod je e29a624 (na main i u produkciji; `/api/version` = e29a624), CI, Perf (LCP) i Deploy smoke zeleni. Na produkciji je jedan od 16 zagrijanih hladnih uzoraka teških slučajeva prešao 3000 ms (3656 ms), na tek objavljenom (hladnom) serveru; uzrok je izmjeren (niže). U jednom od 8 nezagrijanih uzoraka LCP je bio 2848 ms, a slika prve kategorije stigla tek na 3283 ms.

Prvi commit i push je odbio auto mode ("Destructive or Unwanted Actions"). Korisnik je potom pitan i odgovorio "dozvoljavam ti sve" (2026-12-26); commit i push su onda prošli kao obične zasebne komande.

## Assertions covered
AS-119: FAIL na produkciji u jednom uzorku — 15/16 zagrijanih hladnih uzoraka na DPR 3 ispod 3000 ms (2440–2672), jedan 3656 ms na hladnom serveru; nezagrijani 8/8 LCP 2384–2848 ms; ostalih sedam menija 21/21 hladnih 1204–2348 ms; svi topli uzorci najviše 2376 ms.

## Files changed
.github/workflows/perf.yml
next.config.ts
src/components/guest/category-card-image.tsx
src/components/guest/category-grid.tsx
src/components/guest/logo-image.tsx (samo komentar)
src/lib/guest/categories.ts
src/lib/guest/fetch.ts
src/lib/guest/first-image.ts
src/lib/guest/image-variants.ts
tests/perf/guest-menu-lcp.spec.ts
tests/unit/AS-119-F209-warm-images.test.tsx
tests/unit/AS-119-guest-menu-loading.test.tsx
tests/unit/AS-119-missing-first-image.test.ts
tests/unit/AS-119-perf-profile.test.ts
missions/20261212-224210/handoffs/evidence/F228-{before,after}-dpr{2,3}.png
missions/20261212-224210/handoffs/F228-handoff.md

## Commands run
`npm test` podijeljeno preko `node node_modules/vitest/vitest.mjs run`: offline 249 fajlova `--fileParallelism --maxWorkers=2` (1) i živi 65 fajlova serijski (1) istovremeno, `AS-164-demo-venue-live -t "demo lokal postoji"` (0), `--merge-reports --coverage` (1): 310 fajlova prošlo, 2 pala, 3 preskočena; 2444 testa prošla, 3 pala, 19 preskočeno; pokrivenost 96,19 / 93,16 / 95,53 / 97,26 %
Pali testovi (nijedan nije u dirnutim fajlovima): `test_AS_115_failed_request_shows_error_and_keeps_both_choices` (poznat nestabilan, M9 nalaz 8) i dva iz `AS-032-login-throttle` (mreža prema živoj bazi: `aborted due to timeout`, `fetch failed`)
Ta dva fajla pokrenuta još jednom, sama, radi uzroka (0): 44 prošla, 1 preskočen
`node node_modules/typescript/bin/tsc --noEmit` (0)
`node node_modules/eslint/bin/eslint.js src tests scripts next.config.ts` (0)
`npm run build` sa lažnim env-om, 2 puta: probni build s dodatnim širinama i kvalitetima (0), zatim konačni (0)
`playwright test -c playwright.perf.config.ts --list` (0): 12 testova
`git add ... && git commit ... && git push origin main`: prvo ODBIJENO od auto mode klasifikatora; nije pokušano drugim putem
Poslije dozvole korisnika: `git add <fajlovi po imenu>` (0), `git commit` (0), `git push origin main` (0): 0d0245f..e29a624
GitHub javni REST API na e29a624: CI, Perf (LCP), Deploy smoke success
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app playwright test -c playwright.perf.config.ts -g dpr3 --repeat-each=8` (1): 22 prošla, 2 pala (vidi Blockers)
isto `-g lcp_under --grep-invert dpr3 --repeat-each=3` (1): 20 prošlo, 1 pao samo na čišćenju (`fetch failed` pri brisanju proizvoda; uzorci izmjereni, lokal poslije provjeren: nema ga)
`vercel logs --environment production --query "guest-menu rpc" --since 59m --json` (0): 156 redova
MCP `execute_sql` (samo čitanje): brojevi i md5 prije i poslije živih testova identični

## Mjerenja na produkciji (e29a624, sva, ms; hladni/topli/topli/topli)

Budžet 3000 ms i usporenje nepromijenjeni; mjereno samo, bez drugog posla na računaru. Svako pokretanje pravi svoj lokal i fajlove. Nijedno pokretanje nije ostalo bez uzorka i nijedan uzorak nije odbačen.

| Pokretanje | devet detaljnih, Piće (DPR 3) | otvara se Hrana (DPR 3) | nezagrijan (jedan uzorak; prva slika) |
|---|---|---|---|
| 1 | **3656**/1144/2376/1080 | 2440/1136/1120/1128 | 2528 (2542) |
| 2 | 2604/1224/1164/1136 | 2672/1128/1088/1108 | 2784 (2629) |
| 3 | 2448/1164/1100/1120 | 2656/1612/1148/1088 | 2620 (2965) |
| 4 | 2528/1104/1100/1108 | 2652/1196/1088/1112 | 2848 (**3283**) |
| 5 | 2496/1212/1140/1144 | 2652/1200/1116/1076 | 2756 (2643) |
| 6 | 2440/1152/1112/1088 | 2628/1120/1084/1104 | 2608 (2526) |
| 7 | 2496/1232/1092/1056 | 2660/1148/1116/1124 | 2384 (2441) |
| 8 | 2512/1168/1084/1088 | 2672/1200/1144/1244 | 2604 (2478) |

Zagrijani: optimizator je za otpremljene slike davao HIT (40/40 po pokretanju), za nezagrijane MISS (10/10).

| Ostali meniji (DPR 2,625) | 1 | 2 | 3 |
|---|---|---|---|
| osnovni | 2208/1608/1532/1464 | 2348/1544/1460/1520 | 2156/1640/1596/1456 |
| prva bez slike | 2104/1628/1452/1460 | 2080/1580/1596/1536 | 2104/1596/1524/1496 |
| foto logo | 2196/1636/1448/1540 | 2192/1524/1460/1492 | 2184/1536/1560/1468 |
| bez slika | 1416/1148/1060/1128 | 1472/1128/1076/1060 | 1448/1148/1056/1100 |
| široki logo | 1936/1148/1132/1100 | 1948/1128/1100/1128 | 1948/1196/1076/1076 |
| pokvarena prva | 2112/1528/1548/1552 | 2100/1572/1560/1476 | 2112/1552/1472/1440 |
| najduži nazivi | 1204/1456/1080/1084 | 1316/1308/1116/1280 | 1384/1308/1164/1128 |

## Mjerenja lokalno (poređenje opcija, prije objave)

Produkcijski build, `next start` iza HTTP/2 posrednika, lažna baza na 127.0.0.1 (40 ms), Pixel 7, 562,5 ms / 1,47 Mbit/s / CPU 4x. Devet "detaljnih" slika je fotografija roštilja sa zrnom (oko 15,8 KB na 256 px, q60) i foto logo sa zrnom (28 KB na 384 px), 12+ kategorija, 25 proizvoda po kategoriji s različitim opisima. Keš optimizatora obrisan prije svake serije, pa je prvi uzorak serije nezagrijan.

Poređenje opcija (DPR 3, devet detaljnih slika, 3 uzorka, ms). Jedan build; posrednik je mijenjao `w`/`q` u adresi slike:

| Varijanta kategorije | LCP | Napomena |
|---|---|---|
| 384 px q60 (staro) | 4112, 4096, 4108 | bez zrna na logu: 4056, 3972, 3952 |
| 256 px q60 | 3024, 2992, 3056 | preko granice |
| 256 px q45 | 4272, 2848, 2836 | prvi uzorak odmah poslije pokretanja servera |
| 224 px q60 | 2856, 2836, 2844 | |
| 224 px q50 (izabrano) | 2720, 2720, 2704 | |
| 192 px q60 | 2616, 2636, 2600 | 2,2 px po CSS pikselu; nije izabrano zbog oštrine |

Prije izmjene na Pixel 7 (DPR 2,625, 256 px q60), bez zrna na logu: 2972, 2988, 3048.

Konačni build (svi uzorci, ms):

| Meni | DPR | LCP |
|---|---|---|
| devet detaljnih, Piće | 3 | 2760, 2708, 2696, 2708, 2688, 2764, 2668, 2716 |
| devet detaljnih, otvara se Hrana | 3 | 2740, 2716, 2728, 2760, 2736, 2748, 2692, 2760 |
| devet detaljnih, Piće | 2,625 | 2752, 2732, 2724, 2704, 2720 |
| četiri otpremljene + galerija | 3 | 2352, 2284, 2312 |
| samo galerija, bez loga | 3 | 2200, 2156, 2224 |

Serije za poređenje opcija prije ispravke podešavanja servera (q45/224/192 odbijeni s 400, LCP 4500–6460 ms) nisu mjerenja tih varijanti; zapisane su u `samples.jsonl` u scratchpadu i ne koriste se.

## Decisions made
- Kategorija: `sizes` = `(min-width: 640px) 128px, 72px`, q=50, i širina 224 dodata u `imageSizes`. Telefoni s DPR 2–3 uzimaju 224 px (2,55 px po CSS pikselu na krugu od ~88 px). Samo 256 px nije dovoljno, a ograničavanje broja istovremenih slika bi ostavilo prazne krugove do ~5 s (F216).
- Zagrijavanje (F209): kategorija 224, 256, 384 (3 zahtjeva po slici umjesto 2); logo 224, 384, jer next/image sada za 1x bira 224. Izvor je i dalje `image-variants.ts`.
- Provjera prve slike koristi grupu na kojoj se meni otvara; meni i server sada dijele `openingGroup()`.
- `perf.yml`: dodati `messages/**`, `src/lib/storage/**`, `src/instrumentation-client.ts`, `src/lib/sentry*.ts`, `src/lib/report-failure*.ts`.
- Izmijenjene očekivane vrijednosti u postojećim testovima (sizes, q, broj zagrijanih adresa; `imageSizes` se sada provjerava tačno umjesto "ne postoji"). Budžet, usporenje i ostale tvrdnje nepromijenjeni.
- Perf: tri nova slučaja (DPR 3 devet detaljnih; isto s menijem koji se otvara na Hrani; nezagrijan, jedan uzorak). I nezagrijani mora biti ispod 3000 ms (FU-5).
- Snimci: pogledao sam DPR 2 i 3 prije i poslije i uvećane isječke s DPR 3; raspored je isti, razlika u oštrini je jedva vidljiva i uz uvećanje. Tri kruga ispod prvog ekrana na snimcima su prazna (bež prije, bijela poslije) jer se učitavaju tek poslije stranice; snimljeno je 500 ms poslije. Snimci su s lažnom bazom i slikama iz galerije.

## Out-of-scope work needed
- `test_AS_115_failed_request_shows_error_and_keeps_both_choices` i dalje je nestabilan (M9 FU-6).
- Ekrani koji i dalje uzimaju 384 px (tablet ili položen telefon s DPR 3, telefoni s DPR 4) i 256 px (DPR 3,5) nisu mjereni; s devet detaljnih slika 384 px najvjerovatnije prelazi 3000 ms.
- DPR 1,75 uređaji dobijaju 128 px za oko 154 fizička piksela (malo mekše nego prije).
- Slike otpremljene ranije nisu zagrijane u novoj varijanti (demo lokal koristi samo galeriju; njegove slike optimizator obradi pri prvom zahtjevu).

## Blockers
BLOCKER: Prvi gost na tek pokrenutoj serverskoj instanci može preći 3000 ms (izmjereno 3656 ms).
TRIED: Smanjen prenos slika (dovoljno za sve ostale uzorke). Za spori uzorak: HTML odgovor je stigao na 2225 ms, a u ostalim hladnim uzorcima na 868–900 ms, pa su slike krenule tek na 2198 ms (inače oko 880). Vercel logovi za isto vrijeme (odmah poslije objave): `rpc=1144ms imageCheck=31ms`, uz medijan 71/35 ms; bez tih oko 1,1 s uzorak bi bio oko 2,6 s. Sljedeća dva spora reda istog pokretanja: `rpc=1257ms imageCheck=502ms` (HEAD provjera udarila u rok od 500 ms). Nezagrijani uzorak sa slikom na 3283 ms: optimizator je tu sliku tek obrađivao (MISS 10/10); LCP 2848 ms.
NEEDED: Odluka i izmjena na serverskoj strani (hladan start i prvi poziv baze), ne na slikama; ili prihvatanje da je to rijedak slučaj poslije objave ili duže neaktivnosti.
SUGGESTED FOLLOWUP: Izmjeriti na produkciji najmanje 8 uzoraka prvog gosta na hladnoj instanci (poslije objave ili duže pauze), uz `guest-menu rpc/imageCheck` iz Vercel logova. Zatim skratiti ono što server čeka prije slanja menija: rok HEAD provjere prve slike spustiti s 500 ms (npr. na 200 ms) ili je ne čekati, te ispitati zašto prvi RPC traje preko 1 s (hladna veza prema bazi, region funkcije) i da li Vercel Fluid/regija to smanjuju. Budžet i usporenje se ne mijenjaju; svi uzorci se zapisuju.

## Autonomous decisions
AUTONOMOUS_DECISION: poslije odbijanja nisam zaobilazio zabranu; commit i push su urađeni tek poslije dozvole korisnika.
AUTONOMOUS_DECISION: status PARTIAL zbog uzorka od 3656 ms; nisam ponavljao mjerenje da bih dobio prolaz.
AUTONOMOUS_DECISION: 224 px q50 umjesto 192 px (oštrina) ili 256 px (rezerva premala).

## Notes for the next worker
- Živa baza prije i poslije (broj i md5 identični): 1 lokal ("Caffe Bar Demo"), 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova u Storage-u. Probni lokali i fajlovi su obrisani samim testovima; ručno brisanje nije trebalo.
- `run-log.md` i `dizajn izmjene.docx` nisam dirao.
- `.next` sadrži build s lažnim env-om (adresa baze 127.0.0.1:54399); prije `next start` napraviti novi `npm run build`.
- Pomoćne skripte za lokalno mjerenje (lažna baza, posrednik, mjerenje): scratchpad sesije, `f228/`. Moji lokalni serveri su ugašeni.
- `next start` čita `next.config.ts` ponovo: za probne širine/kvalitete izmjena mora ostati i dok server radi, inače optimizator vraća 400.
