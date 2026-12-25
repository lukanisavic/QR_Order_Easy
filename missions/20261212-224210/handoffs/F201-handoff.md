# Handoff: F201 — Isijecanje slike kategorije pri otpremanju (follow-up F198)

## Status
COMPLETE

## Assertions covered
AS-119: PASS — produkcija cec5b37: svježe otpremljene slike hladno 2692–2864 ms (8/8 ispod 3000), demo lokal hladno 1600–2416 ms (10/10).

## Files changed
src/lib/menu/category-image.ts
src/lib/menu/image-compress.ts
src/lib/menu/category-image-client.ts
tests/unit/AS-119-category-image-crop.test.tsx
tests/e2e/AS-119-category-crop-guest.spec.ts
tests/perf/guest-menu-lcp.spec.ts
missions/20261212-224210/handoffs/F201-handoff.md

## Commands run
`npm test` (0) — 266 fajlova prošlo, 1 preskočen; 1993 testa prošla, 3 preskočena; linije 96,51%, grane 92,88%
`npm run typecheck` (0)
`npm run lint` (0)
`npm run test:perf` lokalno (0) — 3/3; LCP 2660, 992, 1004, 976
`npx playwright test AS-119-category-crop AS-067.spec AS-068.spec --workers=1` (0) — 6/6 (Chromium, Pixel 7, Safari, iPhone)
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app npm run test:perf -- -g lcp_under` (0) x 8
`node demo-lcp.cjs <repo> 10` (0) — privremena skripta u scratchpad-u, samo čitanje
`git push origin main` (0); `/api/version` = cec5b37f27c83f8877207e51edb4027251d596ec
GitHub REST API za cec5b37: CI success (verify i e2e), Perf (LCP) success, Deploy smoke success
MCP `execute_sql` (samo čitanje): samo Caffe Bar Demo, 3 naloga, 0 fajlova u Storage-u, 0 poruka, 0 otpremljenih slika kategorija

## Mjerenja (produkcija, cec5b37, SVI uzorci)

Uslovi kao u F198: Playwright Chromium, Pixel 7, CDP kašnjenje 562,5 ms, 1,47 Mbit/s dolje, 0,675 gore, CPU 4x, s razvojne Windows mašine. Budžet 3000 ms. Nijedno pokretanje nije ponovljeno ni izostavljeno.

Svježe otpremljene slike (strogi perf test; uspravna 1067x1600 -> 1067x1067, LCP slika preko optimizatora 55942 B, prije oko 77 KB):

| Pokretanje | Hladni | Topli 1 | Topli 2 | Topli 3 | Hladna slika: početak / prvi bajt / kraj |
|---|---|---|---|---|---|
| 1 | 2864 | 980 | 960 | 976 | 1163 / 1835 / 2844 |
| 2 | 2716 | 980 | 1000 | 1044 | 681 / 1318 / 2701 |
| 3 | 2724 | 1036 | 1044 | 1016 | 670 / 1320 / 2696 |
| 4 | 2712 | 1048 | 1032 | 1008 | 672 / 1256 / 2690 |
| 5 | 2712 | 988 | 992 | 1040 | 676 / 1311 / 2694 |
| 6 | 2692 | 980 | 972 | 964 | 682 / 1300 / 2678 |
| 7 | 2720 | 1012 | 968 | 1000 | 681 / 1288 / 2706 |
| 8 | 2728 | 976 | 980 | 1004 | 681 / 1523 / 2707 |

Demo lokal, hladno (svaki put nov kontekst preglednika): 2416, 2064, 1604, 2056, 2052, 2096, 1624, 1680, 1600, 1628 ms. LCP element: /galerija/kafa.webp.

Uzorak od 23276 ms iz F198 NIJE se ponovio ni u jednom od 10 hladnih demo mjerenja ni u 32 uzorka perf testa; uzrok ostaje nepoznat. Vremena svakog zahtjeva sada ispisuje perf test (`AS-119 zahtjevi uzorka N`).

Poređenje (F198, ffb6230, iste slike bez isijecanja): hladno 2988–3152 ms, 5 od 8 preko budžeta. Rezerva sada: najgori uzorak 136 ms ispod budžeta.

## Decisions made
- Omjer je 1:1, NE 2:1 iz prijedloga F198. Pregled prikaza otpremljene slike kategorije: kartica gosta (h-36, object-cover, omjer od ~1,7 na 280 px do ~4,2 na 638 px), sličica u listi vlasnika i superadmina (size-12, kvadrat, object-cover), pregled prije otpremanja (object URL izabrane datoteke, cijela slika). Isijecanje na 2:1 bi sličici odsjeklo bočne dijelove koji se sada vide, pa je po specu izabran najuži prikazani omjer: 1. Test `crop_removes_nothing_...` to provjerava za sve širine 280–1920 px.
- Siječe se samo visina, i samo kad je slika viša od kvadrata; položene i kvadratne ostaju iste. Siječe se poslije smanjivanja na 1600 px, pa vidljivi dio ima istu rezoluciju kao prije (1200x1600 -> 1200x1200).
- Pregled prije otpremanja nije mijenjan: i dalje pokazuje cijelu izabranu datoteku. Dijelovi iznad i ispod središnjeg kvadrata uspravne slike ni ranije se nisu vidjeli nigdje poslije snimanja.
- Opcija `minAspect` se prosljeđuje samo u `uploadCategoryImageDirect` (jedino mjesto za vlasnika i superadmina); logo nije diran; slika proizvoda u aplikaciji nema; galerija se ne obrađuje.
- Ako kompresija padne, i dalje se šalje dozvoljeni original neisječen (postojeće ponašanje F-AS-067).
- Perf test sada izvršava stvarnu `compressImage` iz `image-compress.ts` (prevedenu `typescript` paketom) u pregledniku, nad bezgubitnim PNG-om. Budžet, usporenje i ostale provjere nisu mijenjani.
- Kvalitet i širina isporučene slike te font nisu mijenjani.

## Out-of-scope work needed
- Već otpremljene uspravne slike ne isijecaju se naknadno; trenutno ih nema (Storage prazan), pa nije potrebno.
- Inter font (~48 KB) se i dalje preuzima poslije LCP slike; ako se rezerva budžeta smanji, to je sljedeći kandidat (odluka o dizajnu).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: omjer isijecanja 1:1 umjesto 2:1, po pravilu iz speca (ne odsijecati ništa što se sada vidi).

## Notes for the next worker
- Ručna provjera (lokalni server, automatizovana u `AS-119-category-crop-guest.spec.ts`): (1) vlasnik na /panel/kategorije otpremi uspravnu sliku 1200x1800 -> sačuvan objekat 1067x1067; (2) superadmin isto na /admin/lokali/<id>/meni -> isto, sličice pokazuju isti kadar; (3) gost na /m/<token> vidi središnji dio slike u kartici. Snimci ekrana: C:\Users\Korisnik\AppData\Local\Temp\claude\s\222946479885\scratchpad\gost-kartice.png i superadmin-slicice.png.
- Ako se sličica ili kartica preoblikuje u uži omjer od 1:1, treba smanjiti `CATEGORY_IMAGE_MIN_ASPECT`.
- Logovi mjerenja: scratchpad `f201-prod-1..8.log`, `f201-demo.log`.
