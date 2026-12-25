# Handoff: F212 — Početna stranica: animacije

## Status
COMPLETE

## Assertions covered
AS-195: PASS — terasa sa 4 stola i jednim konobarom; „Prije“ (stolovi mašu) i „Sa QR Order Easy“ (svi poručili) se smjenjuju na 5,5 s, dugmad biraju stanje i zaustavljaju smjenu; unit (geometrija putanje i oblačića) i e2e (sudari mjereni na ekranu kroz 40 tačaka petlje na 375 i 1280 px).
AS-196: PASS — samo prva posjeta početnoj, kraj najkasnije 1,9 s od otvaranja (ako stranica stigne poslije 1,3 s, preskače se), nema je na meniju gosta, prijavi i registraciji; bez JavaScripta i pri povratku se ne vidi.
AS-197: PASS — uz smanjeno kretanje nema učitavanja, nema pokrenutih CSS animacija ni automatske smjene; oba stanja i svi koraci dostupni.
AS-005: PASS — koraci se pojave kao i ranije, telefon pokazuje 4 ekrana (QR, spisak, korpa, telefon konobara) redom ili na klik u red.
AS-021: PASS — sve je ručno crtan SVG/HTML, bez nove biblioteke ikonica i bez slika u sceni i učitavanju.
AS-022: PASS — bez horizontalnog skrolovanja na 375/768/1280 (i postojeći testovi na 360/375/390/1280), dugmad >= 44 px, tekst u oblačićima >= 12,5 px.

## Files changed
src/app/(marketing)/page.tsx
src/components/landing/venue-story.tsx, venue-stage.tsx (novo), venue-art.tsx (novo)
src/components/landing/how-it-works.tsx, how-it-works-animation.tsx
src/components/landing/intro-animation.tsx (novo), landing.css (novo)
src/components/landing/mock/guest-list-screen.tsx, cart-screen.tsx, staff-phone-screen.tsx, guest-tabs.tsx, product-names.ts (novo); guest-menu-screen.tsx, qr-screen.tsx, staff-panel.tsx
src/lib/landing/scene.ts (novo)
messages/sr.json, messages/en.json
tests/unit/AS-195-AS-196-AS-197-landing-animations.test.tsx (novo)
tests/e2e/AS-195-AS-196-AS-197-landing-animations.spec.ts (novo)
missions/20261212-224210/handoffs/evidence/F212-*.png (27 snimaka: scena 2 stanja, telefon 4 koraka, učitavanje 3 trenutka; 375/768/1280)
missions/20261212-224210/handoffs/F212-handoff.md
Nijedan postojeći test nije mijenjan.

## Commands run
`npm test` podijeljeno: 232 offline fajla (`--fileParallelism --maxWorkers=3`, živi izuzeti sa `--exclude`) i živi fajlovi serijski u tri dijela, pa `vitest run --merge-reports --coverage` (1) — 289 fajlova prošlo, 1 preskočen, 1 pao; 2182 testa prošla, 2 preskočena; pokrivenost 95,72 / 93,25 / 94,49 / 96,71 %. Jedini pad: AS-169 (lint), jer su moje privremene .cjs skripte bile u repou; skripte uklonjene i `npx vitest run tests/unit/AS-169.test.ts` (0) 4/4
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test AS-001-AS-003 AS-005 AS-006 AS-007 AS-008 AS-010 AS-017 AS-020 AS-022 AS-195-AS-196 --workers=1 --project=desktop-chromium` (0) — 35/35; F085 snimci koje e2e prepisuje vraćeni
`git push origin main` (0) — 58b07b732b011a697afa387f4c35647da01d09f5
GitHub javni REST API: CI (verify success, e2e success) i Deploy smoke success na 58b07b7; `/api/version` = 58b07b7
Playwright na produkciji 375/768/1280 (0): scena, telefon, učitavanje snimljeni i pogledani, bez grešaka u konzoli, bez horizontalnog skrolovanja
MCP `execute_sql` (samo čitanje, poslije svih testova): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka

### LCP početne (ms)
Metoda: Playwright, Pixel 7, `waitUntil: load` + 3,5 s, 7 uzoraka; svaki uzorak nov kontekst (prva posjeta), pa odmah ponovno učitavanje (povratak). „Sporo“ = profil iz tests/helpers/perf-profile.ts (562,5 ms, 1,44 Mbps, CPU 4x); „brzo“ = bez usporenja. LCP element je uvijek pasus podnaslova.

| Mjerenje | posjeta | uzorci | medijana |
|---|---|---|---|
| prije, lokalni build, sporo | prva | 4120 3568 3508 3312 3328 3520 3172 | 3508 |
| poslije, lokalni build, sporo | prva | 4828 2044 3184 3164 1976 2204 2440 | 2440 |
| prije, lokalni build, sporo | povratak | 1340 1380 1428 1440 1340 1428 1416 | 1416 |
| poslije, lokalni build, sporo | povratak | 1372 1404 1436 736 1416 1292 1652 | 1404 |
| prije, produkcija, sporo | prva | 4788 3584 4756 3844 4132 3444 3700 | 3844 |
| poslije, produkcija, sporo | prva | 5380 1952 1852 2552 2212 2000 2284 | 2212 |
| prije, produkcija, sporo | povratak | 1816 1892 1884 1436 1836 1400 1364 | 1816 |
| poslije, produkcija, sporo | povratak | 764 768 800 772 780 732 740 | 768 |
| prije, produkcija, brzo | prva | 2704 416 688 428 768 604 856 | 688 |
| poslije, produkcija, brzo | prva | 528 492 424 544 428 524 548 | 524 |
| prije, produkcija, brzo | povratak | 316 248 248 300 496 340 412 | 316 |
| poslije, produkcija, brzo | povratak | 236 224 232 268 184 216 200 | 224 |
| poslije, lokalni build, brzo | prva | 496 452 452 432 428 428 376 | 432 |
| poslije, lokalni build, brzo | povratak | 244 228 232 220 208 132 228 | 228 |

Zaključak: LCP početne nije pogoršan. Razliku naniže ne pripisujem sigurno ovoj izmjeni (mreža i zagrijavanje variraju). Na sporom profilu stranica stiže prekasno, pa se učitavanje preskače.

## Decisions made
- Scena je SVG + CSS (bez nove biblioteke). Raspored i putanje su podaci u `lib/landing/scene.ts`; test dokazuje da konobar ne ulazi u stol ni pod oblačić i da se oblačići ne preklapaju.
- Poboljšanja u odnosu na maketu: konobar hoda kroz prolaze (u gužvi trči i zastaje kod stolova, poslije hoda sporo); oblačići su gornji sloj; stolovi su razmaknuti.
- Ispod 640 px je poseban raspored (dva reda po dva stola), da tekst ostane čitljiv (oko 14 px na 375).
- Učitavanje: mala inline skripta uz sloj koji je inače `display:none`; oznaka u `localStorage` (`qoe-intro`), bez kolačića. Trajanje = najviše 1,6 s i kraj najkasnije 1,9 s od navigacije; dodir ili tipka preskaču. Ako se preskoči zbog spore mreže, ne prikazuje se ni kasnije (i dalje važi „samo prva posjeta“).
- Stilovi animacija su u `landing.css`, koji uvozi samo početna; na produkciji je to zaseban CSS fajl koji /prijava i /m/ ne učitavaju. Zajednički CSS (73052 B) sadrži i nekoliko novih Tailwind klasa; veličinu prije izmjene nisam mjerio. Profil i prag za meni gosta nisu mijenjani; Perf (LCP) posao se na ovaj push ne pokreće (samo noću, ručno ili na izmjenu njegove konfiguracije).
- Oba teksta scene su u HTML-u (neaktivni `invisible`), pa nema pomjeranja rasporeda i bez JavaScripta se vide oba.
- Međunarodni nazivi (Espresso, Cappuccino, Latte macchiato) nisu u prevodima, jer postojeći AS-003 test traži da se svaki ključ razlikuje.

## Out-of-scope work needed
- `/iskljucen` i dalje nudi Viber (već navedeno u F211, za F220).
- `Toaster` je i dalje taman na svijetloj početnoj (F218–F220).
- Poslije noćnog Perf (LCP) posla provjeriti da je zelen na 58b07b7.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: stolovi na sceni nose brojeve 1, 2, 4, 7 i tekstove iz odobrenog ekrana.
AUTONOMOUS_DECISION: uz smanjeno kretanje scena počinje u stanju „Prije“ (kao maketa).

## Notes for the next worker
- `getAnimations()` u e2e služi za premotavanje hoda (`walk-*`); za scenu koristiti `data-testid="venue-stage"` (`data-scene`, `data-running`).
- E2E koji mjeri ili snima početnu treba postaviti `localStorage qoe-intro=1`, inače prvih 1,6 s stoji sloj učitavanja.
- Na Windowsu `vitest run $(spisak)` sa svim offline fajlovima prelazi granicu komandne linije; koristiti `--exclude=` za žive.
- Privremene .cjs skripte u repou obaraju AS-169 (lint).
