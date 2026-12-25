# Handoff: F198 — Strožija i ponovljiva LCP provjera

## Status
PARTIAL

## Assertions covered
AS-119: FAIL — na produkciji (ffb6230) demo lokal hladno 2,50–2,96 s (10 od 11 mjerenja; jedno 23,3 s), ali strogi perf test sa svježe otpremljenim uspravnim slikama hladno 2,99–3,15 s (5 od 8 preko 3000 ms). Topli pristupi 1,09–1,85 s.

## Files changed
src/app/m/[token]/page.tsx
vercel.json
tests/perf/guest-menu-lcp.spec.ts
tests/unit/AS-119-guest-menu-loading.test.tsx
(ranije u ovom feature-u, prethodni radnik: e7e88f6 i 4839346, vidi `git show`)

## Commands run
`npm test` (1) — 1986 prošlo, 3 preskočena, 2 pala u AS-169 (TS1501 u mom novom testu, ispravljeno dok je suite radio)
`npx vitest run tests/unit/AS-169` (0) — 10/10 poslije ispravke
`npx vitest run tests/unit/AS-119 tests/unit/AS-099` (0) — 47/47
`npm run typecheck` (0)
`npm run lint` (0)
`npm run test:perf` lokalno (0 ili 1, zavisi od hladnog uzorka; vidi tabelu)
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app npm run test:perf -- -g lcp_under` (8 puta nad ffb6230: 3 prošla, 5 preko budžeta)
GitHub REST API: ffb6230 — CI success (uključuje puni npm test), Perf (LCP) success, Deploy smoke success
Supabase MCP `execute_sql` (samo čitanje): živa baza ima samo Caffe Bar Demo, 3 naloga, 0 poruka, 0 fajlova u Storage-u

## Mjerenja

Uslovi: Playwright Chromium, Pixel 7, CDP: kašnjenje 562,5 ms, 1,47 Mbit/s dolje, 0,675 gore, CPU 4x (Lighthouse DevTools "slow 4G"), sa razvojne Windows mašine (Vercel rub fra1). "Hladno" = prazan keš preglednika; u perf testu su i slike tek otpremljene (nema ih u kešu optimizatora). Lighthouse CLI nije pokretan.

| Gdje | Verzija | Hladni LCP (ms) |
|---|---|---|
| Produkcija, perf test | 4839346 (prije) | 6212 (1 uzorak) |
| Produkcija, demo lokal | 4839346 (prije) | 6024, 6424, 5984 |
| Produkcija, perf test | ffb6230 | 3044, 2992, 3064, 3152, 2996, 3060, 3020, 2988 |
| Produkcija, demo lokal | ffb6230 | 2676, 2708, 2528, 2956, 2520, 2688, 2668, 2624, 2504, 2540, 2756; dodatno jedno 23276 |
| Lokalno (HTTP/2 posrednik), bez mojih izmjena | 4839346 | 3248, 4684 |
| Lokalno, sa izmjenama | ffb6230 i međustanja | 2936, 3048, 3152, 3172, 3176, 3180, 4740 |

Lokalna sporost hladnog uzorka je od mašine/mreže, ne od izmjene: isti test bez izmjena daje 3248 i 4684 ms; vrijeme ide na prvi bajt slike (optimizator lokalno povlači original iz Supabase Storage-a, 1,4–2,4 s od početka mjerenja).

Ono 23276 ms (demo, LCP element ista prva slika, HTML stigao za 0,9 s) nije se ponovilo u 8 sljedećih uzoraka i detalji zahtjeva za njega nisu sačuvani. Uzrok nepoznat.

## Decisions made
- Nekomitovane izmjene prethodnog radnika, pregledane:
  - `w-full` na `<main>`: ZADRŽANO, dokazano. Na produkciji je meni bio širok 320 px na telefonu od 412 px i širio se dok slike stižu, pa je kasnija kartica (pivo.webp) postajala novi LCP na ~6 s. Poslije: 412 px, LCP element je prva kartica.
  - Uklanjanje `sizes` sa slike kartice: ODBAČENO. Sa `w-full` sve kartice imaju istu veličinu (LCP size 54432 i sa `sizes`), a na telefonu se ionako bira isti fajl od 640 px.
  - Perf test (uspravna + položena slika, čekanje odloženih slika, provjera širine): ZADRŽANO, strožije je.
  - Perf test "LCP element mora biti baš prva otpremljena slika": ODBAČENO, nestabilno (palo 1 od ~6 pokretanja). Ostaje komitovana provjera "neka otpremljena slika ovog lokala"; kasni LCP i dalje hvata budžet na sva 4 uzorka. Tačan uzrok zamjene elementa nisam dokazao (pretpostavka: redoslijed dekodiranja slika iste veličine iz keša).
- `vercel.json` `regions: ["dub1"]`: funkcije su radile u iad1 (SAD), a baza je u eu-west-1 (`x-vercel-id: fra1::iad1` prije, `fra1::dub1` poslije). Izvor: https://vercel.com/docs/functions/configuring-functions/region i https://vercel.com/docs/project-configuration/vercel-json#regions (provjereno 2026-12-25). Važi za cijelu aplikaciju, ne samo za meni.
- Budžet, usporenje mreže i postojeći testovi nisu olabavljeni.
- FU-5 stavke: DevTools profil, brisanje keša slika, Storage slika, build prije testa i noćni CI posao bez tajni (perf.yml) već su urađeni u e7e88f6/4839346.

## Out-of-scope work needed
- Slika kategorije se u kartici prikazuje oko 2,6:1, a uspravna slika s telefona se šalje cijela (640x960, 77 KB), pa se većina piksela preuzme i odsiječe. Vidi SUGGESTED FOLLOWUP.
- Demo lokal i gostovi preuzimaju i Inter font (~47 KB) u prozoru LCP-a. Sistemski font na /m bi to uklonio, ali mijenja izgled (odluka o dizajnu).
- `perf.yml` se ne pokreće na izmjenu `vercel.json` (nije potrebno za lokalno mjerenje).

## Blockers
BLOCKER: AS-119 nije pouzdano ispunjen na produkciji za lokal sa svježe otpremljenim uspravnim slikama (hladno 2,99–3,15 s, budžet 3,0 s).
TRIED: w-full (uklonjen kasni LCP, ~6,2 s -> ~3,0 s), funkcije u dub1; prethodni radnik: prioritet prve slike, quality 60, odlaganje ostalih slika, bez preload-a fonta, bez zod-a u bundle-u gosta.
NEEDED: manje bajtova za LCP sliku (kod), bez mijenjanja budžeta.
SUGGESTED FOLLOWUP: Kod otpremanja slike kategorije (vlasnik i superadmin, src/lib/menu/image-compress.ts i pozivaoci) centralno isjeći sliku na omjer 2:1 prije WebP kompresije (kartica je object-cover, centar, ~2,6:1 na telefonu i ~2,2:1 na desktopu, pa se izgled ne mijenja), samo za kategorije, ne za logo. Uspravna 1067x1600 tada daje oko 640x320 umjesto 640x960 (procjena: 40–50 KB i ~200 ms manje na slow 4G; izmjeriti). Perf test seeding uskladiti s novom kompresijom (test i dalje treba koristiti stvarnu funkciju kompresije, ne ručno namještene dimenzije) i izmjeriti produkciju najmanje 8 puta hladno; sve ispod 3000 ms. Provjeriti postoje li već otpremljene slike koje treba ponovo isjeći (trenutno nijedna: Storage je prazan).

## Autonomous decisions
AUTONOMOUS_DECISION: Vercel regija funkcija prebačena na dub1 uz bazu (jednostavno se vraća brisanjem vercel.json).
AUTONOMOUS_DECISION: nisam snižavao kvalitet/širinu slike niti mijenjao font gosta radi prolaza, jer to vidljivo mijenja izgled.

## Notes for the next worker
- Produkcijsko mjerenje: jedno pokretanje `-g lcp_under` traje ~35 s; ne ograničavaj ga `timeout`-om kraćim od 60 s, jer test na kraju briše svoje redove i slike.
- `npm test` lokalno traje oko 25 minuta.
- `sleep`/komande duže od 180 s u Bash alatu idu u pozadinu.
- MCP korišten: mcp__supabase__execute_sql.
- `supabase/.temp/` i `missions/.../run-log.md` nisam komitovao.
