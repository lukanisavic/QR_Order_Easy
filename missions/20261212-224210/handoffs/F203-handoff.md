# Handoff: F203 — Brz prvi ekran za svaki uobičajen meni (FU-B)

## Status
PARTIAL

## Assertions covered
AS-119: FAIL (strogo po DoD) — produkcija 1bbf79d: 54 od 56 hladnih uzoraka ispod 3000 ms; 6 od 7 menija 8/8 (najgori 2888 ms). Meni sa obrisanim fajlom prve slike: 6/8, dva uzorka preko (4876 i 3204 ms). Svi topli uzorci 960-1448 ms.

## Files changed
src/components/guest/category-grid.tsx
src/components/guest/category-card-image.tsx
src/components/guest/logo-image.tsx
src/lib/guest/first-image.ts (novo)
src/lib/guest/fetch.ts
.github/workflows/perf.yml
tests/perf/guest-menu-lcp.spec.ts
tests/unit/AS-119-first-screen-menus.test.tsx (novo)
tests/unit/AS-119-missing-first-image.test.ts (novo)
tests/unit/AS-098-guest-branding.test.tsx
tests/e2e/AS-098-guest-branding.spec.ts
tests/e2e/AS-155-AS-156-AS-157-guest-venue-settings.spec.ts
missions/20261212-224210/handoffs/F203-handoff.md

## Commands run
`npx vitest run tests/unit/AS-119-first-screen` na starom kodu (1) — 6/6 palo
`npm test` podijeljeno: offline fajlovi (`--fileParallelism --maxWorkers=3`) pa živi fajlovi serijski, `--merge-reports --coverage` (1) — 279 fajlova prošlo, 1 pao, 1 preskočen; 2048 testova prošlo, 12 preskočeno (preskočeni uključuju suite koji je pao); pokrivenost 95,51 / 92,92 / 94,03 / 96,5 %
`npx vitest run tests/unit/AS-131-AS-061-AS-130-order-status-live` sam (0) — 10/10 (u punom pokretanju mu je istekao mrežni rok pri pravljenju test korisnika)
Napomena: prvi pokušaj paralelnog pokretanja nije uopšte pokrenuo žive fajlove (zajednički `coverage/` folder); drugi proces treba `--coverage.reportsDirectory`
`npm run lint` (0), `npm run typecheck` (0)
`npm run test:perf -- -g lcp_under` lokalno (1, 1, 0) — stari kod, novi bez provjere na serveru, konačni
`npx playwright test AS-098-guest-branding AS-155-AS-156 AS-119-category-crop AS-048-AS-066 --workers=1` lokalno — 23/24, pad na 1x1 logu; poslije ispravke AS-098 8/8, AS-155 2/2
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app npm run test:perf -- -g lcp_under` x 8 — 6 pokretanja 7/7, 2 pokretanja 6/7
GitHub REST API: 1bbf79d — Perf (LCP) success (9/9), Deploy smoke success, CI FAILURE (e2e, pixel-7 AS-155: logo 1x1); 2137bd3 — CI success (verify i e2e), Deploy smoke success
MCP `execute_sql` (samo čitanje): samo Caffe Bar Demo, 3 naloga, 3 profila, 0 fajlova u Storage-u, 0 poruka; meni demo lokala isti (md5) kao prije rada

## Mjerenja

Uslovi nepromijenjeni: Pixel 7, CDP kašnjenje 562,5 ms, 1,47/0,675 Mbit/s, CPU 4x, budžet 3000 ms. Ništa nije ponovljeno radi prolaza.

### Produkcija 1bbf79d (hladni/topli/topli/topli, ms), 8 pokretanja redom
| Meni | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| osnovni | 2728/1144/1132/1184 | 2732/1096/1124/1156 | 2744/1132/1092/1152 | 2752/1048/1088/1004 | 2720/1140/1128/1116 | 2700/1148/1120/1144 | 2724/1116/1080/1108 | 2696/976/992/972 |
| prva kategorija bez slike | 2756/1144/1116/1048 | 2712/1136/1128/1448 | 2816/1264/1148/1092 | 2708/1028/968/988 | 2704/1196/1032/1104 | 2748/1144/1132/1232 | 2708/1084/1176/960 | 2732/1048/984/1020 |
| foto logo 1600x1200 (731 KB) | 2864/1092/1136/1072 | 2880/1300/1096/1176 | 2860/1148/1188/1052 | 2848/1060/1032/1004 | 2888/1064/1224/1172 | 2888/1184/1084/1192 | 2888/988/960/1020 | 2868/968/996/992 |
| bez ijedne slike | 2496/1164/1140/1076 | 2528/1072/1180/1096 | 2656/1088/968/976 | 2604/1080/1120/1124 | 2672/1092/1176/1076 | 2540/1072/1076/1152 | 2468/1016/984/1004 | 2516/976/996/1032 |
| bez slika, široki logo (LCP je logo) | 2544/1124/1088/1156 | 2568/1192/1100/1136 | 2456/984/1008/988 | 2548/1048/1100/1164 | 2520/1276/1120/1108 | 2444/1116/1060/1020 | 2484/980/960/976 | 2452/964/976/972 |
| prva slika obrisana | **4876**/1436/984/1016 | 2724/1076/1068/1196 | **3204**/1024/972/988 | 2696/1264/1088/1128 | 2716/1128/1104/1132 | 2728/1172/1052/1448 | 2740/1016/1020/1448 | 2696/1028/964/976 |
| najduži naziv lokala (120) i stola (80) | 2720/1036/1220/1136 | 2720/1324/1116/1140 | 2708/1052/980/980 | 2712/1104/1120/1080 | 2720/1036/1064/1000 | 2704/1112/1108/1120 | 2720/968/976/968 | 2720/1020/1012/988 |

Dva uzorka preko budžeta:
- Pokretanje 1 (4876): HTML stranice je stigao do kraja tek u 3439 ms (inače oko 670), slika je zatražena tek u 3485. Uzrok nije dokazan. Provjera na serveru čeka najviše 500 ms po slici, pa sama ne objašnjava 2,8 s. Posebna proba na produkciji (8 svježih lokala s obrisanom i 8 s ispravnom prvom slikom): prvi odgovor 195-270 ms protiv 163-380 ms, drugi zahtjev do 713 ms. Pretpostavka: hladan start funkcije.
- Pokretanje 3 (3204): HTML na vrijeme, slika zatražena u 674 ms, ali je optimizator prvi bajt dao tek u 2620 ms (inače 1250-1450).

### Lokalno (HTTP/2 posrednik), jedno pokretanje po stanju, hladni uzorak (topli svi 840-1656)
| Meni | stari kod | prioritet + logo, bez provjere na serveru | konačni |
|---|---|---|---|
| osnovni | 2804 | 2672 | 2672 |
| prva bez slike | **6448** | **3216** (prvi bajt slike 2674) | 2656 |
| foto logo | **3020** | 2808 | 2832 |
| bez slika | 2328 | 2568 | 2248 |
| bez slika, široki logo | 2164 (LCP je bio naziv, dug naziv) | 2400 | 2560 |
| prva slika obrisana | **6256** | **5484** | 2688 |
| najduži nazivi | 2676 | 2780 | 2720 |

### CI (perf.yml, 1bbf79d, lokalni stek): hladni
2620, 2608, 2772, 2084, 2128, 2616, 2616 (redom kao u tabeli iznad); topli 924-988.

## Decisions made
- Prioritet dobija prva vidljiva kategorija sa slikom koja radi (ne `index === 0`). Ostale i dalje čekaju load, jer su iste veličine pa ne mogu postati novi LCP, a da idu odmah dijelile bi vezu s prvom. Poslije pokvarene slike ostale čekaju i da zamjenska stigne.
- Slike kategorija: provjera `complete && naturalWidth === 0` na mount-u (kao logo u F200).
- Samo klijentska zamjena nije dovoljna za obrisan fajl (hydration na 4x CPU je oko 4 s): server sada HEAD-om provjerava samo prvu sliku iz Storage-a (najviše 3 redom, rok 500 ms) i nepostojeću izostavlja. Galerija se ne provjerava. Svaki drugi odgovor ostavlja sliku.
- Logo ide kroz next/image (width 192: srcset 256/384, q75), `fetchPriority="low"`. Vrlo široki logo (8:1) je na gustom ekranu blago mekši nego original.
- Slike od 1 px: na 2x ekranu preglednik ih prijavljuje širine 0, pa bi ih provjera na mount-u sakrila. Provjereno posebnom probom; stvarni logo to nije. E2E testovi AS-098 i AS-155 sada koriste 16x16 umjesto 1x1; tvrdnje su iste.
- Testovi koji su poredili `src` loga sada porede parametar `url` (src je /_next/image, nekad apsolutan jer next/image ponovo dodjeljuje src).
- perf test: isti osnovni test (ime i provjere) plus 6 menija; budžet i usporenje nisu mijenjani. perf.yml filtri prošireni po FU-B.
- `notice`: meni gosta nema polje obavijesti, pa je mjeren samo dugačak naziv. Pokvaren logo se uklanja (mali, ne mijenja LCP element) — pokriven testovima F200, nije posebno mjeren. Korpa iz localStorage i osvježavanje unutar kategorije nisu prvi ekran skeniranja i nisu mjereni.
- Auto mode je ODBIO `apply_migration` (izmjena `get_guest_menu` na produkcijskoj bazi, da RPC ne vraća slike kojih nema). Nisam ga primijenio drugim putem; fajl migracije, njen test i pomoćna skripta su obrisani, baza nije mijenjana. Zamijenjeno provjerom u kodu aplikacije.

## Out-of-scope work needed
- Ako je slika prve kartice privremeno nedostupna (mreža, 5xx) umjesto obrisana, zamjena i dalje čeka hydration (lokalno izmjereno za obrisan fajl bez provjere na serveru: 5484 ms).
- U folderu repozitorijuma su se tokom rada pojavili `dizajn izmjene.docx` i `~$zajn izmjene.docx` (korisnikovi, nisam ih dirao ni komitovao).
- FU-F (brisanje slike na koju baza možda pokazuje) je stvarni način da prva slika ostane bez fajla.

## Blockers
BLOCKER: 2 od 56 hladnih produkcijskih uzoraka preko 3000 ms (4876, 3204), oba u meniju s obrisanom prvom slikom; rezerva kod ostalih hladnih uzoraka je samo 110-550 ms.
TRIED: prioritet na prvu ispravnu sliku, provjera prije hydration-a, provjera obrisane slike na serveru, manji logo; proba trajanja odgovora na produkciji (nije reprodukovala spori HTML).
NEEDED: ukloniti cijenu prve obrade slike i/ili utvrditi uzrok sporog HTML odgovora.
SUGGESTED FOLLOWUP: Poslije uspješnog otpremanja slike kategorije i loga (vlasnik i superadmin) aplikacija jednom zatraži iste /_next/image adrese koje meni koristi (slika 640 q60, logo 256 i 384 q75, Accept image/webp), tako da prvi gost ne plaća obradu (izmjereno oko 1,2-1,9 s do prvog bajta). Istovremeno u `GuestMenuContent` izmjeriti i zabilježiti (Server-Timing ili log) trajanje RPC-a i HEAD provjere, pa iz Vercel logova objasniti odgovor od 3,4 s. Zatim novih najmanje 8 hladnih uzoraka po meniju (`npm run test:perf -- -g lcp_under` na produkciji), svi zapisani.

## Autonomous decisions
AUTONOMOUS_DECISION: poslije odbijene migracije obrisana slika se provjerava u serverskom kodu (jedan HEAD po učitavanju menija sa slikama iz Storage-a; demo lokal koristi galeriju i nema nijedan).
AUTONOMOUS_DECISION: dodao sam 4 menija više od 3 iz FU-B, po zadatku.

## Notes for the next worker
- Produkcijsko mjerenje: jedno pokretanje traje oko 2 min, 8 oko 20 min. U scratchpad-u ima starih `prod-*.log` iz ranijih feature-a; provjeri vrijeme fajla.
- `-g lcp_under` preskače test koji broji sve porudžbine u bazi (korisnik ručno poručuje u demo lokalu, pa bi mogao lažno pasti).
- CI (`CI` workflow) testira produkcijski build; lokalni e2e na dev serveru nije uhvatio pad AS-155.
- MCP: `execute_sql` (čitanje), `apply_migration` (odbijen).
- `run-log.md` (izmijenio orkestrator) i `supabase/.temp/` nisu komitovani.
