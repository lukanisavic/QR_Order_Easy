# Handoff: F223 — Logo se iscrtava uvijek, brži koraci na početnoj

## Status
COMPLETE

## Assertions covered
AS-209: PASS — animacija se prikazuje pri svakom otvaranju i osvježavanju početne, kraj najkasnije 1,9 s, preskače se dodirom/tipkom i na sporoj mreži, nema je bez JavaScripta, na meniju gosta, prijavi i registraciji; promjena jezika, link unutar stranice i povratak iz keša je ne ponavljaju (unit, e2e, produkcija 375/768/1280).
AS-005: PASS — koraci se smjenjuju na oko 2,5 s (produkcija: 2493 i 2495 ms), prelaz 0,2 s; klik na korak i dalje zaustavlja smjenu.
AS-197: PASS — uz smanjeno kretanje nema učitavanja ni pokrenutih CSS animacija ni smjene; sav sadržaj dostupan.

## Files changed
src/components/landing/intro-animation.tsx
src/components/landing/how-it-works-animation.tsx
src/components/landing/landing.css (samo komentar)
tests/unit/AS-195-AS-197-AS-209-landing-animations.test.tsx (preimenovan iz AS-195-AS-196-AS-197)
tests/e2e/AS-195-AS-197-AS-209-landing-animations.spec.ts (preimenovan iz AS-195-AS-196-AS-197)
missions/20261212-224210/handoffs/evidence/F223-*.png
missions/20261212-224210/handoffs/F223-handoff.md

## Commands run
`npx vitest run tests/unit/AS-195-AS-197-AS-209-landing-animations.test.tsx tests/unit/AS-005` (0) — 34/34
isti novi unit testovi sa starim `src` (`git stash -- src`) (1) — 5 padaju, 23 prolaze
`npm test` podijeljeno: offline fajlovi (`--fileParallelism --maxWorkers=3`, 60 živih izuzeto sa `--exclude`), pa živi serijski u tri dijela, pa `vitest --merge-reports --coverage` (0) — 292 fajla prošla, 1 preskočen; 2202 testa prošla, 2 preskočena; pokrivenost 95,72 / 93,25 / 94,49 / 96,71 %
`npx playwright test AS-001 AS-005 AS-006 AS-007 AS-008 AS-010 AS-013 AS-017 AS-020 AS-022 AS-195-AS-197 --workers=1 --project=desktop-chromium` (0) — 39/39; F085 snimci koje e2e prepisuje vraćeni
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0), `npm run build` (0)
`git push origin main` (0) — 85c000ecb043ca13ac262356303e3194b99710cf
GitHub javni REST API: CI success i Deploy smoke success na 85c000e; `/api/version` = 85c000e
Playwright na produkciji 375/768/1280, dva otvaranja zaredom (0) — snimci pogledani, bez grešaka u konzoli, bez horizontalnog skrolovanja
MCP `execute_sql` (samo čitanje, poslije testova): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka

## Decisions made
- Novo otvaranje = novi dokument. `back_forward` navigacija se preskače (povratak iz HTTP keša); iz bfcache skripta se ionako ne izvršava, a `pagehide` gasi sloj da se ne nastavi poslije povratka. Playwright Chromium ne koristi bfcache, pa e2e pokriva `back_forward` granu.
- Promjena jezika (server action + `router.refresh`) ne učitava nov dokument; dokazano oznakom na `window` u e2e. Zato nije dodata nikakva posebna oznaka za jezik.
- Stara oznaka `localStorage qoe-intro` se briše pri svakom otvaranju; blokirano skladište više ne sprečava animaciju. Id sloja je ostao `qoe-intro`.
- Pravilo za sporu mrežu nepromijenjeno (ostalo manje od 0,6 s do roka 1,9 s znači bez animacije).
- Smjena 3600 -> 2500 ms, prelaz 300 -> 200 ms. Animacija restorana (5,5 s) nepromijenjena.
- AS-196 je povučen; njegovi testovi zamijenjeni AS-209 testovima uz napomenu u test fajlu.

## Početna: učitavanje (LCP, ms) i cijena animacije
Metoda F212: produkcija, Playwright, Pixel 7, `load` + 3,5 s, 7 uzoraka, novi kontekst pa odmah ponovno učitavanje. Sporo = 562,5 ms, 1,44 Mbps, CPU 4x. Prije = 102620f, poslije = 85c000e.

| mreža | posjeta | prije: uzorci | medijana | animacija | poslije: uzorci | medijana | animacija |
|---|---|---|---|---|---|---|---|
| sporo | prva | 5296 2592 2468 3984 2500 1900 2316 | 2500 | 0/7 | 2900 2248 2168 2400 2808 2572 2708 | 2572 | 0/7 |
| sporo | ponovo | 1428 1448 1684 1476 924 1580 1472 | 1472 | 0/7 | 772 780 740 772 828 780 712 | 772 | 7/7 |
| brzo | prva | 992 1024 756 604 900 672 852 | 852 | 7/7 | 420 384 428 452 764 472 436 | 436 | 7/7 |
| brzo | ponovo | 396 304 356 324 312 296 388 | 324 | 0/7 | 224 232 188 216 236 188 172 | 216 | 7/7 |

Zaključak: izmjereni LCP nije pogoršan (razlike naniže i +72 ms na sporoj prvoj posjeti su u rasponu variranja). LCP ne vidi sloj preko sadržaja: pri ponovnom otvaranju korisnik sada stranicu vidi tek kad animacija završi (najkasnije 1,9 s od otvaranja), što je cijena koja je ranije postojala samo na prvoj posjeti i koju je korisnik tražio. LCP budžet i usporavanje menija gosta nisu dirani.

## Out-of-scope work needed
- Nema novih.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: povratak Nazad/Naprijed se ne računa kao novo otvaranje ni kada pregledač stranicu učita iz keša.

## Notes for the next worker
- Ako kratko poslije novog objavljivanja otvorena kartica promijeni jezik, Next može uraditi puno učitavanje (neslaganje verzija) i tada se logo vidi; to nije testirano ni posebno spriječeno.
- Na produkciji je prvo "hladno" otvaranje na 375 px jednom preskočilo animaciju (stranica stigla prekasno); ponovljena dva puta po dva otvaranja prošla su.
- E2E na početnoj: sačekati `#qoe-intro` da bude sakriven (`open(page)` u landing spec-u); oznaka u localStorage više ne preskače animaciju.
