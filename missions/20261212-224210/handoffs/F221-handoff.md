# Handoff: F221 — Demo lokal: hrana

## Status
COMPLETE

Kod 4ebaa22 je na main i na produkciji (`/api/version` = 4ebaa2263bf8640fc903739a0a5d7551cc25290f). CI (verify + e2e), Perf (LCP) i Deploy smoke za taj SHA: success.

## Assertions covered
AS-208: PASS — demo seed ima 8 kategorija hrane sa proizvodima (6 novih); živi Caffe Bar Demo ima iste; na produkciji se svaka otvara i ima 3 ili 4 proizvoda.
AS-164: PASS — unit testovi seed-a (lažna baza), test sadržaja i živa provjera „demo lokal postoji“ (kategorije, proizvodi, stolovi, profili). Testovi prijave demo naloga iz istog fajla NISU pokrenuti lokalno (zabrana); CI ih vrti na lokalnom steku.
AS-199: PASS — dugmad Piće/Hrana mijenjaju kategorije na istoj stranici (unit F221, snimci produkcije 375/768/1280).

## Files changed
src/lib/demo/demo-venue.ts
src/components/guest/my-orders.tsx
messages/sr.json
messages/en.json
tests/unit/AS-208-AS-199-AS-164-F221-demo-food.test.tsx (novo)
tests/unit/AS-164-demo-venue-seed.test.ts
tests/unit/AS-164-demo-venue-live.test.ts
tests/unit/AS-198-AS-199-AS-200-menu-groups.test.ts
missions/20261212-224210/handoffs/evidence/F221-*.png (15)
missions/20261212-224210/handoffs/F221-handoff.md

## Commands run
`npm test` podijeljeno (vitest): offline (`--fileParallelism --maxWorkers=3`, živi izuzeti sa `--exclude`) 244 fajla / 1985 testova (0); živi serijski (`--no-file-parallelism`, bez AS-164-demo-venue-live) 58 prošlo, 1 preskočen, 344 testa (0); `AS-164-demo-venue-live -t "demo lokal postoji"` 1 prošao, 2 preskočena (0); `--merge-reports --coverage` (0): 303 fajla prošla, 1 preskočen, 2330 testova prošlo, 4 preskočena; pokrivenost 96 / 93,07 / 95,14 / 97,04 %
`npm run typecheck` (0), `npm run lint` (0; 12 upozorenja samo iz generisanih `.vitest` izvještaja)
MCP `execute_sql`: šema, okidači i ograničenja; brojevi i md5 prije; jedan `do` blok samo sa INSERT; brojevi i md5 poslije, ponovljeni na kraju (0)
`git push origin main` (0): 4ebaa22
GitHub javni REST API: CI, Perf (LCP), Deploy smoke na 4ebaa22 — sva tri success
Playwright skripte van repoa (samo gledanje produkcije): snimci i provjere na 375/768/1280, 8 hladnih LCP uzoraka (0)

## Živi demo: prije i poslije (broj i md5 svih kolona; „stari“ = redovi koji su postojali prije upisa)

| Skup | Prije | Poslije (i na kraju) |
|---|---|---|
| lokal (podešavanja) | 1 / 66aab020… | 1 / 66aab020… |
| stare kategorije | 7 / 51272b99… | 7 / 51272b99… |
| stari proizvodi | 25 / d687efb1… | 25 / d687efb1… |
| stolovi | 6 / 7ebfaea2… | 6 / 7ebfaea2… |
| porudžbine | 2 / 4fb2ddbc… | 2 / 4fb2ddbc… |
| stavke porudžbina | 3 / 128cd2f0… | 3 / 128cd2f0… |
| zahtjevi | 6 / ddf2a534… | 6 / ddf2a534… |
| profili lokala | 2 / d037891c… | 2 / d037891c… |

Ukupno sada: 13 kategorija i 46 proizvoda (dodato 6 i 21). Stanje baze na kraju: 1 lokal, 3 naloga, 3 profila, 0 fajlova, 0 poruka.

Dodato (pozicije 7–12, grupa hrana): Predjela (3), Salate (3), Pizze (4), Tjestenina (3), Roštilj (4), Glavna jela (4). Nijedan naziv nije već postojao. Sendviči i Deserti nisu mijenjani.

### Hladni LCP demo menija na produkciji (Pixel 7, spori 4G, CPU 4x, profil nepromijenjen; prag 3000 ms)
LCP: 2068, 2620, 2248, 2368, 2444, 2528, 2504, 2400 ms. Prva slika kategorije: 1719–2157 ms. Prvi ekran (Piće) nije mijenjan.

## Decisions made
- Seed skripta NIJE pokrenuta na živoj bazi: za postojeći lokal radi i UPDATE (`paid_until`). Umjesto nje jedan atomski `do` blok sa sadržajem iz `DEMO_CATEGORIES`, koji preskače kategoriju ako naziv već postoji (bezbjedno ponoviti).
- Nazivi prate ugrađene prijedloge i slike: „Tjestenina“ (ne „Paste“), „Pizze“ (slika `pice.webp`).
- Predjela su bez slike jer je galerija nema; meni prikazuje ikonicu, kao na odobrenom ekranu Hrana. Zato je `DemoCategory.image` sada `string | null`.
- Nove kategorije su na kraju `DEMO_CATEGORIES`, da seed i živi demo imaju isti redoslijed.
- Dodatak (F217): prazan ekran „Moje“ ima „Pogledaj meni“ / „View menu“ (ključ `guest.viewMenu`), ponašanje isto; kad porudžbine postoje ostaje „Poruči još“.
- Izmijenjeni postojeći testovi, samo zbog novog sadržaja: AS-164 seed (25→46 proizvoda, pozicija vraćene kategorije 7→`DEMO_CATEGORIES.length`, samo Predjela smiju biti bez slike), AS-164 live (broj kategorija sa slikom ne računa Predjela), AS-198-AS-199-AS-200 (grupe novih kategorija). Provjere ponašanja nisu slabljene; nijedan test nije mijenjan zbog teksta dugmeta.
- Na snimku 1280×800 cijele stranice Playwright crta fiksnu donju traku preko sadržaja; provjereno da na kraju skrola ostaje 25 px razmaka, a snimak `F221-hrana-1280.png` je napravljen na visini 900.

## Out-of-scope work needed
- Nema novog. Galeriji i dalje nedostaju slike za Predjela i Žestoka pića (poznato iz design-decisions).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: dodato 6 kategorija (Predjela, Salate, Pizze, Tjestenina, Roštilj, Glavna jela); Doručak, Supe i Burgeri nisu dodati.
AUTONOMOUS_DECISION: nazivi jela, opisi i cijene su izmišljeni primjeri po uzoru na odobreni ekran.
AUTONOMOUS_DECISION: lokalno nisu pokretani e2e testovi; CI e2e na 4ebaa22 je zelen.

## Notes for the next worker
- `AS-164-demo-venue-live.test.ts` se prijavljuje kao demo nalozi lozinkama iz `.env`; kad je to zabranjeno, pokretati ga sa `-t "demo lokal postoji"`.
- Živi test AS-164 traži da živi demo ima bar onoliko proizvoda koliko `DEMO_CATEGORIES`: ko mijenja sadržaj seed-a mora ga (uz dozvolu) dodati i uživo.
- Meni gosta je na produkciji samo gledan: nijedna porudžbina ni poziv nisu poslati.
- MCP alati: execute_sql.
