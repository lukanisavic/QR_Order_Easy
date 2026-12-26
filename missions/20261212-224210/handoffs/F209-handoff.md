# Handoff: F209 — Zagrijavanje slika poslije otpremanja i mjerenje odgovora menija (follow-up F203)

## Status
COMPLETE

Kod aplikacije je 21cbb5a, a 62013a1 dodaje samo rok čekanja u perf testu. Oba su na main; produkcija (`/api/version`) je 62013a1. Mjerenja ispod su na 21cbb5a.

## Assertions covered
AS-119: PASS — produkcija 21cbb5a: 56 hladnih uzoraka (7 menija x 8), svi ispod 3000 ms (1236–2552); svih 224 uzorka (hladni i topli) najviše 2552 ms; slika prve kategorije stigla najkasnije na 2692 ms. Dva pokretanja osnovnog menija nisu dala uzorke (vidi Decisions made). Budžet i usporenje nepromijenjeni.

## Files changed
src/lib/guest/image-variants.ts (novo)
src/lib/guest/fetch.ts
src/components/guest/category-card-image.tsx
src/components/guest/logo-image.tsx
src/components/panel/use-category-upload.ts
src/components/panel/venue-settings-form.tsx
tests/unit/AS-119-F209-warm-images.test.tsx (novo)
tests/unit/AS-119-guest-menu-loading.test.tsx
tests/perf/guest-menu-lcp.spec.ts
missions/20261212-224210/handoffs/F209-handoff.md

## Commands run
`npm test` podijeljeno (`node node_modules/vitest/vitest.mjs run`): offline `--fileParallelism --maxWorkers=3` i živi serijski istovremeno, zatim `AS-164-demo-venue-live -t "demo lokal postoji"`, pa `--merge-reports --coverage` (0): 305 fajlova prošlo, 1 preskočen; 2343 testa prošla, 4 preskočena; pokrivenost 96 / 93,1 / 95,17 / 97,03 %
`npx tsc --noEmit` (0), `npx eslint src tests` (0)
Novi test nad starim komponentama (`git stash -- src/components`) (1): 2 od 8 padaju (otpremanje slike kategorije i loga ne zagrijava)
`npm run test:perf -- -g lcp_under` lokalno (1): 4/7; 3 pala na mrežnim greškama prema udaljenoj bazi i na 504 jedne obrade; ponovljena ta 3 (1): 2 prošla, 1 pao samo na 504 obrade (LCP 1368–1680). Svi izmjereni lokalni uzorci ispod 3000 ms
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app npx playwright test -c playwright.perf.config.ts -g lcp_under` x 8 (pokretanja 1 i 4: 6/7, ostala 7/7), pa x 2 samo `-g on_simulated_mobile_4g` (0)
`git push origin main` (0): 21cbb5a, 62013a1
GitHub javni API: 21cbb5a — CI, Perf (LCP), Deploy smoke success; 62013a1 — CI (verify + e2e), Perf (LCP), Deploy smoke success
`vercel logs --query "guest-menu rpc"` (0): 224 reda
MCP `execute_sql`: brojevi i md5 prije i poslije

## Mjerenja (produkcija 21cbb5a; hladni/topli/topli/topli, ms)

"Hladni" je prvi gost poslije vlasnikovog otpremanja: test izvrši isto zagrijavanje kao aplikacija, u posebnom kontekstu preglednika.

| Pokretanje | osnovni | prva bez slike | logo fotografija | bez slika | široki logo | pokvarena prva | najduži nazivi |
|---|---|---|---|---|---|---|---|
| 1 | - | 2552/1776/1608/1676 | 2320/1708/1752/1600 | 1464/1332/1176/1140 | 1960/1312/1168/1184 | 2232/1912/2024/1724 | 1508/1336/1152/1232 |
| 2 | 2272/1788/1708/1620 | 2232/1932/1816/1744 | 2296/1796/1624/1652 | 1732/1404/1112/1228 | 1960/1340/1132/1248 | 2248/1772/1720/1540 | 1648/1304/1240/1244 |
| 3 | 2492/1808/1684/1724 | 2228/1824/1720/1656 | 2324/1888/1676/1820 | 1656/1276/1204/1120 | 1960/1324/1228/1208 | 2248/1832/1672/1708 | 1484/1260/1164/1164 |
| 4 | - | 2212/1740/1588/1596 | 2320/1828/1724/1664 | 1696/1260/1156/1236 | 1944/1256/1200/1100 | 2260/1880/1792/1632 | 1660/1312/1144/1208 |
| 5 | 2296/1872/1704/1620 | 2220/1748/1596/1640 | 2344/1776/1772/1784 | 1576/1316/1148/1168 | 1972/1280/1164/1312 | 2236/1808/1684/1660 | 1292/1304/1240/1348 |
| 6 | 2424/1556/1464/1564 | 2220/1588/1560/1476 | 2316/1584/1472/1452 | 1424/1144/1072/1048 | 1940/1188/1072/1068 | 2244/1600/1460/1448 | 1236/1276/1476/1304 |
| 7 | 2304/1552/1488/1516 | 2200/1472/1456/1496 | 2316/1640/1456/1492 | 1320/1124/1076/1080 | 1940/1148/1092/1116 | 2224/1556/1452/1544 | 1396/1476/1200/1156 |
| 8 | 2296/1848/1800/1720 | 2240/1772/1680/1708 | 2356/1668/1748/1680 | 1680/1288/1220/1148 | 1948/1412/1140/1168 | 2276/1832/1684/1700 | 1660/1344/1312/1216 |
| 9 | 2276/1804/1664/1628 | - | - | - | - | - | - |
| 10 | 2288/1792/1716/1604 | - | - | - | - | - | - |

Optimizator: svih 704 zahtjeva za otpremljene slike iz mjerenih stranica dalo je `x-vercel-cache: HIT`, a zagrijavanje prije toga MISS. Trajanje zagrijavanja (2–10 adresa) na produkciji: oko 0,4–4 s.
Ranije (F216, e762099): hladni uzorak s foto logom do 3524 ms.
Server (Vercel logovi, 224 učitavanja): RPC medijan 58 ms, najviše 310 ms; HEAD provjera slike medijan 30 ms, najviše 540 ms.

## Decisions made
- Zagrijavanje radi preglednik vlasnika ili superadmina (`new Image()`), ne server: isti Accept kao kod gosta i isti bliži Vercel čvor. Ne čeka se i nikad ne baca grešku.
- Varijante: kategorija w=256 i 384, q=60; logo w=256 i 384, q=75 (nove veličine iz F216; F203 je navodio 640). `image-variants.ts` je zajednički izvor za `sizes`, kvalitet i širinu loga; unit test poredi zagrijane adrese sa stvarnim `srcset`-om menija, a perf test provjerava da meni ne traži nezagrijanu varijantu otpremljene slike.
- Zagrijava se samo poslije uspješnog snimanja (kategorija: vlasnik i superadmin kroz isti hook; logo: vlasnik). Galerija i obrisan fajl se ne zagrijavaju.
- Perf test otprema admin klijentom (mimo aplikacije), pa izvršava isti fajl `image-variants.ts` u pregledniku, jedno po jedno otpremanje. Čekanje je ograničeno na 30 s po slici; neuspjela obrada je `expect.soft` (uzorci se ipak mjere).
- AS-119-guest-menu-loading: provjera teksta `quality={60}` zamijenjena sa `CATEGORY_IMAGE_QUALITY === 60` i `quality={CATEGORY_IMAGE_QUALITY}`; tvrdnja je ista.
- `fetchGuestMenu` piše jedan red po učitavanju (`guest-menu rpc=…ms imageCheck=…ms`), bez tokena i naziva, da se spor odgovor može objasniti (traženo u F203 follow-upu).
- Pokretanje 1: osnovni meni pao u pripremi (`read ECONNRESET` s lokalne mašine prema bazi). Pokretanje 4: isti test prekoračio 180 s prije prvog uzorka. Ta dva uzorka nisu nikad nastala, pa sam osnovni meni izmjerio još 2 puta (9 i 10) da ih bude 8. Nijedan izmjeren uzorak nije odbačen.

## Out-of-scope work needed
- Slike otpremljene prije ove izmjene nisu zagrijane, a ni obrađene varijante poslije isteka keša (31 dan; Vercel tada obično daje staru i obnavlja u pozadini). Demo lokal koristi samo galeriju.
- Zagrijavanje se ne ponavlja: ako vlasnik odmah zatvori stranicu ili obrada vrati 504, prvi gost plaća obradu kao i prije.
- Gost na uređaju koji traži drugu širinu (npr. DPR 1: 96 ili 128) nije pokriven; telefoni i tableti s DPR 2–3 jesu.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: dodata 2 pokretanja samo za osnovni meni jer dva uzorka nisu nastala zbog greške u pripremi i prekoračenog vremena testa.
AUTONOMOUS_DECISION: ostatak mog prekinutog testa obrisao sam po id-u (vidi Notes).

## Notes for the next worker
- Živa baza prije i poslije identična (broj i md5): 1 lokal, 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova.
- Prekinuti test (pokretanje 4) ostavio je lokal `5464a43f-0cd6-40fa-8926-697f6fec99f7` ("test-lcp", 0 porudžbina, 0 profila, 0 fajlova). Obrisao sam samo njega (products, tables, categories, venues) kratkom skriptom s admin klijentom, kao što to radi čišćenje testa.
- Uzrok visenja u pokretanju 4 nije dokazan (trag je prepisan sljedećim pokretanjem). Zapis o zagrijavanju se nije ispisao, pa je najvjerovatnije visio zahtjev u zagrijavanju; zato rok od 30 s. Za produkcijska mjerenja koristiti poseban `--output` po pokretanju.
- Lokalni perf (lokalni `next start` + udaljena baza) je nepouzdan: optimizator ima rok oko 7 s za dohvat iz Storage-a.
- `getImageProps` u Node testu ne koristi `next.config` (kvalitet 60 bi postao 75), zato `image-variants.ts` sam gradi adrese.
- `vercel logs --query "guest-menu rpc"` (Hobby čuva samo kratko, podrazumijevano zadnjih 30 min).
- MCP alati: execute_sql (samo čitanje).
