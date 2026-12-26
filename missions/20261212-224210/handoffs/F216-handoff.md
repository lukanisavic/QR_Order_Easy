# Handoff: F216 — Meni gosta: početni ekran

## Status
COMPLETE

Kod je na main i na produkciji (`/api/version` = e762099). Nije čisto stanje baze: ostala su 2 moja test lokala (vidi Blockers).

## Assertions covered
AS-199: PASS — bež pozadina s ukrasom (inline SVG), logo ili zamjenski znak, MENI, naziv lokala, sto; unit (F216, AS-098) i slike 375/768/1280.
AS-200: PASS — dugmad Piće/Hrana mijenjaju kategorije na mjestu; početna grupa po `venue_first_menu_group`; jedna grupa: bez dugmadi; prazna prva: otvara se druga.
AS-201: PASS — okrugle slike po tri u redu s pločicom u boji lokala; kategorija bez slike dobija ikonu.
AS-202: PASS — donja traka Meni/Moje/Konobar/Plati/Korpa s brojem stavki; sve dosadašnje funkcije dostupne kroz nju (unit, e2e).
AS-203: PASS — povratak iz kategorije vraća grupu i skrol, i dugmetom i Back u browseru (skripta u pravom browseru, lokalno i na produkciji: 89→89, 221→221).
AS-204: PASS — tekst na boji lokala >= 4,5:1 za širok raspon boja; ako ni bijeli ni smeđi ne dostižu, koristi se crni (boja lokala se ne mijenja).
AS-098: PASS — boja i logo lokala na pločicama i dugmetu Korpa; podrazumijevana narandžasta.
AS-099: PASS — slike kategorija kroz next/image, pokvarena slika daje ikonu odnosno znak.
AS-101: PASS — skrivene kategorije se ne prikazuju (postojeći testovi, e2e).
AS-116: PASS — jezik i tekstovi iz poruka (sr/en); postojeći testovi i e2e.
AS-117: PASS — telefon 375 bez vodoravnog skrola, dugmad >= 44 px, vidljiv fokus.
AS-119: PASS s napomenom — poslije uključenja `inlineCss` na produkciji 223 od 224 uzorka ispod 3000 ms; jedan hladni 3524 ms (prvi bajt tek na 3147 ms: Vercel optimizator slike za tek otpremljen logo test lokala, zatim 1260/1204/1192). F209 (zagrijavanje slika) pokriva taj slučaj.

## Files changed
next.config.ts (experimental.inlineCss)
src/app/globals.css
src/app/m/layout.tsx
src/app/m/[token]/page.tsx
src/components/guest/{bottom-nav,category-icon,decor,mark,notice,panel}.tsx (novo)
src/components/guest/{category-card-image,category-grid,header,load-error,logo-image,my-orders,product-list,service-buttons}.tsx
src/components/guest/cart/guest-menu-cart.tsx
src/lib/venue/settings.ts
messages/sr.json, messages/en.json
tests/unit/AS-199-AS-204-F216-guest-menu.test.tsx (novo)
tests/helpers/open-category.ts (`openWaiter`)
tests/perf/guest-menu-lcp.spec.ts
postojeći unit i e2e testovi (spisak u Decisions made)
missions/20261212-224210/handoffs/evidence/F216-*.png

## Commands run
`npm test` podijeljeno: offline (`node node_modules/vitest/vitest.mjs run --fileParallelism --maxWorkers=3`, živi izuzeti sa `--exclude`) 239 fajlova / 1912 testova, živi serijski u tri dijela, pa `--merge-reports=.vitest/f216/reports --coverage` (0): 298 fajlova prošlo, 1 preskočen; 2259 testova prošlo, 2 preskočena; pokrivenost 95,95 / 93,1 / 95,1 / 96,93 %
Poslije `inlineCss`: `npx vitest run` F216 + AS-119 + AS-169 (0) 56/56; puni paket za taj commit prošao u CI
`npm run typecheck` (0), `npm run lint` (0; 2 upozorenja iz starog `.vitest/cov-live`), `npm run build` (0)
`npx playwright test <guest e2e> --workers=1 --project=desktop-chromium --project=pixel-7` na lokalnom `next start`: 95 prošlo, 2 pala (AS-205: test nije otvorio karticu Konobar); poslije popravke AS-205 2/2
`npm run test:perf -- -g lcp_under` lokalno (0): 7/7, hladni 1524–2372 ms
`git push origin main`: 99fc0a7 i e762099; GitHub javni API: oba CI (verify + e2e) success, Perf (LCP) success, Deploy smoke success
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app npx playwright test -c playwright.perf.config.ts -g lcp_under` — 4 prolaza prije, 8 na 99fc0a7, 8 na e762099
Skripta sa slikama ekrana na produkciji (moji test lokali, počišćeni): bez grešaka na strani
MCP `execute_sql` čitanje: orders 2, service_requests 6, 0 fajlova, 0 poruka, 3 naloga

### Mjerenja na produkciji (ms; hladni/topli/topli/topli; Pixel 7, spori 4G, CPU 4x, prag 3000 nepromijenjen)

Prije (stari izgled, cb1adfc/c054be7):

| Prolaz | osnovni | prva bez slike | logo fotografija | bez slika | široki logo | pokvarena prva | najduži nazivi |
|---|---|---|---|---|---|---|---|
| 1 | 3864/1120/1040/1116 | 2752/1016/1068/1080 | 2860/1056/1084/1028 | 2600/1072/1056/1076 | 2588/1084/1112/1096 | 2724/1076/1120/1144 | 2724/1024/1012/1112 |
| 2 | 2788/1096/1040/1108 | 2744/1092/1024/1080 | 2884/1016/1084/1132 | 2500/1092/1104/1152 | 2532/1036/1080/1160 | 2708/1096/1040/1128 | 2712/1068/1056/1140 |
| 3 | 2720/1116/1100/1112 | 2732/1060/1104/1100 | 2872/1036/1008/1068 | 2504/1076/1044/1056 | 2368/1032/1104/836 | 2720/1140/1132/1104 | nema uzorka |
| 4 | 2752/1024/1084/1152 | 2720/1048/1040/1124 | 2872/1068/1068/1140 | 2576/1156/1012/1048 | 2544/1016/1004/1092 | 2736/1048/1164/1084 | 2732/1088/1184/1088 |

Novi izgled bez `inlineCss` (99fc0a7): hladni do 3088 ms, zato nije ostavljeno:

| Prolaz | osnovni | prva bez slike | logo fotografija | bez slika | široki logo | pokvarena prva | najduži nazivi |
|---|---|---|---|---|---|---|---|
| 1 | 2672/1684/1592/1360 | 2632/1636/1524/1476 | 2456/1564/1472/1488 | nema uzorka | 2292/1016/1136/1064 | 2828/1728/1540/1460 | 2896/1212/1100/1044 |
| 2 | 2624/1560/1548/1488 | 2640/1576/1544/1520 | 2868/1684/1548/1520 | 2516/1104/1148/1108 | 2600/1152/1052/1080 | 2916/1708/1468/1560 | 2948/1212/1104/1012 |
| 3 | 2640/1712/1592/1544 | 2508/1720/1544/1508 | 2992/1684/1480/1488 | 2684/1060/1104/1148 | 2620/1248/1052/1156 | 2472/1664/1564/1700 | 2496/1100/1036/1100 |
| 4 | 2972/1732/1568/1564 | 2548/1704/1480/1536 | 2952/1492/1616/1572 | 2728/1044/1160/1200 | 2568/1064/1124/1188 | 2988/1604/1556/1464 | 2936/1628/1080/1004 |
| 5 | 2544/1608/1532/1544 | 2888/3008/1564/1388 | 2852/1620/1608/1664 | 2604/1060/1068/1088 | 2484/1000/1056/1192 | 3040/1672/1524/1484 | 2640/1216/1028/1044 |
| 6 | 2464/1720/1592/1464 | 2556/1732/1520/1476 | 3088/1640/1572/1492 | 2524/1040/984/1168 | 2660/1108/1092/1080 | 2908/1632/1488/1532 | 2640/1124/1108/1024 |
| 7 | 2592/1688/1476/1512 | 2380/1644/1564/1432 | 2624/1636/1572/1508 | 2684/1092/1060/1076 | 2520/1036/1052/1148 | 2600/1644/1540/1408 | 2372/1348/1036/1100 |
| 8 | 3048/1644/1544/1528 | 2604/1740/1440/1540 | 2788/1664/1652/1452 | 2352/1036/1120/1056 | 2640/1076/1128/1092 | 2900/1652/1556/1552 | 2932/1284/1096/1104 |

Konačno (e762099, `inlineCss`):

| Prolaz | osnovni | prva bez slike | logo fotografija | bez slika | široki logo | pokvarena prva | najduži nazivi |
|---|---|---|---|---|---|---|---|
| 1 | 2504/1832/1608/1640 | 2192/1724/1628/1624 | 2284/1780/1716/1636 | 1660/1176/1132/1136 | 2448/1372/1172/1152 | 2716/1876/1708/1716 | 1556/1308/1200/1192 |
| 2 | 2224/1904/1716/1708 | 2208/1600/1720/1640 | 2288/1660/1796/1720 | 1564/1500/1152/1180 | 1932/1196/1208/1152 | 2264/1844/1724/1680 | 1476/1404/1168/1236 |
| 3 | 2272/1720/1696/1676 | 2240/1908/1632/1656 | 2296/1832/1724/1748 | 1732/1284/1124/1168 | 1920/1304/1152/1180 | 2224/1856/1636/1640 | 1556/1228/1104/1116 |
| 4 | 2268/1840/1672/1628 | 2184/1728/1716/1700 | 2272/1828/1712/1736 | 1644/1160/1228/1172 | 1916/1424/1184/1208 | 2216/1792/1684/1672 | 1408/1380/1200/1224 |
| 5 | 2248/1812/1684/1700 | 2276/1768/1676/1736 | 2292/1656/1656/1592 | 1628/1280/1140/1152 | 3524/1260/1204/1192 | 2172/1708/1744/1672 | 1436/1312/1208/1228 |
| 6 | 2248/1888/2928/1732 | 2188/1800/1636/1632 | 2280/1784/1668/1560 | 1708/1228/1180/1152 | 1972/1284/1192/1140 | 2180/1920/1668/1612 | 1412/1312/1128/1172 |
| 7 | 2264/1780/1488/1640 | 2260/1812/1688/1644 | 2256/1820/1772/1652 | 1540/1204/1240/1176 | 1932/1304/1168/1224 | 2248/1848/1652/1660 | 1604/1216/1136/1216 |
| 8 | 2208/1816/1616/1500 | 2184/1832/1740/1804 | 2260/2040/1640/1740 | 1684/1412/1104/1172 | 1924/1356/1152/1160 | 2192/1876/1764/1672 | 1576/1276/1172/1152 |

## Decisions made
- LCP: prvo iscrtavanje čekalo je poseban CSS fajl koji dijeli propusnost sa skriptama i slikama (FCP ~2,4 s, sadržaj ~300 ms kasnije). `experimental.inlineCss` (next.config.ts, izvan spiska Touches; važi za sve stranice, ~15 KB više HTML-a) skida taj zahtjev.
- Slike: prvih 9 (prvi ekran) `eager`, prva `fetchPriority=high`, ostale ispod čekaju `load`; `sizes="(min-width: 640px) 160px, 96px"`, quality 60. Sa samo jednom eager slikom LCP je bio 5,4–6 s, jer krugovi iste veličine razlikuju se za koji piksel i kasniji postaje LCP.
- Perf test: za slučajeve sa karticama LCP element smije biti bilo koja slika kategorije (i galerija); uz to je dodata provjera da prva slika kategorije stigne prije praga, imena test lokala skraćeno na "test-lcp". Prag i usporenje nisu mijenjani.
- `readableTextColor`: tamni tekst je sada smeđi #3b2015 (ne #111111), crni kao rezerva.
- Naziv stola koji počinje sa "Sto" prikazuje se bez prefiksa "Sto:".
- Panel (podešavanja lokala) koristi isti `readableTextColor`, pa njegov pregled prikazuje smeđi tekst.
- Izmijenjeni postojeći testovi (izgled namjerno promijenjen): unit AS-098-guest-branding (nema trake u boji ni prop brandColor; pločica, Korpa, zamjenski znak), AS-098-AS-099-F155 (pokvaren logo daje znak), AS-114-AS-115 (ide preko kartice Konobar), AS-109 (AS_118 ograničen na panel korpe), AS-087-AS-094 (mock korpe iscrtava header), AS-119-loading (12 kategorija, 9 eager, nove sizes), AS-119-first-screen (više od 9 kategorija), AS-119-crop (klase), AS-155 logic i ui (smeđa boja); e2e AS-048-AS-066, AS-087, AS-098, AS-111, AS-114, AS-155, AS-172, AS-205.

## Out-of-scope work needed
- F217: izbor količine (stepper) u spisku proizvoda; konačan izgled spiska, korpe, Mojih porudžbina, Konobara i Plati.
- F209: zagrijavanje optimizovanih slika (jedini uzorak preko praga).
- F221: demo slike hrane.

## Blockers
Feature nema blokada. Čišćenje baze nije dovršeno: MCP `execute_sql` sa DELETE traži potvrdu korisnika koja je istekla (10 min), i nisam brisao drugim putem.
Ostala su dva moja test lokala na produkciji (bez porudžbina, profila i fajlova; nastala neuspjelim prolazima perf testa):
- 0d5c1324-282a-4721-a7f7-c0090157985f ("test-e2e-f154 perf-f089 ...", 0 stolova, 12 kategorija)
- b3d52780-65bc-4893-829b-be4bad196d98 ("test-lcp", 1 sto, 12 kategorija)

SUGGESTED FOLLOWUP: orkestrator (uz potvrdu) briše products, tables, categories pa venues za samo ta dva id-a i provjeri da je ostao 1 lokal, 3 naloga, 0 fajlova.

## Autonomous decisions
AUTONOMOUS_DECISION: uključen `experimental.inlineCss` radi praga AS-119.
AUTONOMOUS_DECISION: kad ni bijeli ni smeđi tekst ne dostižu 4,5:1, koristi se crni umjesto mijenjanja nijanse boje lokala.
AUTONOMOUS_DECISION: naslov panela za konobara je "Pozovite konobara" da ne ponavlja tekst dugmeta.

## Notes for the next worker
Struktura za F217:
- `app/m/layout.tsx`: omotač `.theme-guest` + `GuestDecor`; visina donje trake je `--guest-nav`.
- `cart/guest-menu-cart.tsx`: ljuska; stanje kartice (menu|orders|waiter|pay|cart), `useServiceRequests(token)`, meni ostaje montiran (`inert`) dok je panel otvoren.
- `panel.tsx` (`GuestPanel`): okvir za Moje, Konobar, Plati i Korpu; `bottom-nav.tsx` (`BottomNav`).
- `category-grid.tsx`: grupe, mreža, prikaz kategorije, history stanje {guestCategory, guestGroup, guestScroll}; `product-list.tsx` je mjesto za stepper.
- `service-buttons.tsx`: `useServiceRequests` + `ServicePanel`.
- Boje: klase `guest-accent` i `guest-plaque` (koriste `--brand-color` / `--brand-contrast`).
- U e2e: za konobara prvo `openWaiter(page)` iz `tests/helpers/open-category.ts`.
- Perf test koji padne usred prolaza može ostaviti test lokal; provjeriti `venues` poslije mjerenja.
