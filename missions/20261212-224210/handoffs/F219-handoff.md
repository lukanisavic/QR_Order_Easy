# Handoff: F219 — Panel vlasnika: novi izgled

## Status
COMPLETE

Kod e15aee5 (e6a00e7 izgled + e15aee5 ispravka jednog e2e testa) je na main i na produkciji (`/api/version` = e15aee5). CI (verify + e2e) i Deploy smoke na e15aee5: success. Perf (LCP) je prošao na e6a00e7 (posljednji commit koji mijenja `src`).

## Assertions covered
AS-207: PASS — vlasnik (/panel i /nalog): svijetla tema (i dijalozi i obavijesti), tamnoplava bočna traka sa devet stavki, narandžasta aktivna stavka i broj aktivnih porudžbina; na telefonu dugme „Meni“ sa cijelim spiskom (unit F219, snimci). Superadmin prelazi u F220.
AS-192: PASS — dio za vlasnika: tačno jedan SVG logo na tamnoplavom u zaglavlju/traci panela (unit F219, AS-192-logo).
AS-186: PASS — četiri perioda kao dugmad od 44 px, izabrano označeno i narandžasto (unit F219, F103/F172 testovi prolaze).

## Files changed
src/components/panel/{owner-frame,icons,home-title,week-chart}.tsx, ui.ts, use-active-order-count.ts (novo)
src/lib/panel/{active-count,home-week}.ts (novo)
src/components/panel/{sidebar,home-summary,trial-banner,owner-stats-section,tables-manager,table-qr,tables-section,qr-pdf-export,qr-pdf-section,categories-manager,categories-section,new-category-fields,group-picker,products-manager,products-section,staff-form,staff-list,staff-section,venue-settings-form,venue-settings-section}.tsx
src/components/staff/staff-nav.tsx
src/components/locale-switcher.tsx
src/app/globals.css
src/app/panel/{layout,layout-content,page}.tsx, panel/{kategorije,podesavanja,proizvodi,statistika,stolovi,zaposleni}/page.tsx
src/app/nalog/content.tsx
messages/sr.json, messages/en.json
tests/unit/AS-207-AS-192-AS-186-F219-owner-look.test.tsx (novo)
tests/unit/AS-034-area-pages.test.tsx
tests/e2e/AS-041.spec.ts
missions/20261212-224210/handoffs/evidence/F219-*.png
missions/20261212-224210/handoffs/F219-handoff.md

## Commands run
`npm test` podijeljeno (vitest): offline (`--fileParallelism --maxWorkers=3`, živi izuzeti sa `--exclude=`) (0), živi fajlovi serijski (0), `--merge-reports --coverage` (0): 301 fajl prošao, 1 preskočen; 2309 testova prošlo, 2 preskočena; pokrivenost 95,98 / 93,08 / 95,12 / 97,03 %. Raniji offline prolaz pao je samo na AS-169 (lint), jer je moja privremena .cjs skripta bila u repou; premještena i sve ponovljeno.
`npm run lint` (0; upozorenja samo iz generisanih `.vitest` izvještaja), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test` 25 specifikacija panela vlasnika (AS-029 … AS-198) `--workers=1 --project=desktop-chromium` na `next start -p 3000` sa praznim Resend varijablama (0): 44/44. Stari dokazni snimci koje e2e prepiše vraćeni.
`npx playwright test AS-041 AS-034 AS-155` (0): 3/3 poslije ispravke
Privremena skripta sa snimcima (375/768/1280; sve stranice, dijalozi, obavijest, meni i fokus, prazan lokal, engleski, superadmin meni testnog lokala) (0): bez vodoravnog skrola, bez meta ispod 44 px, bez grešaka u konzoli; test lokali i nalozi obrisani po id-u u `finally` (fail: [])
`git push origin main` (0): e6a00e7, e15aee5; CI na e6a00e7: verify success, e2e failure (166 prošlo, 1 palo: AS-041); na e15aee5: success
MCP `execute_sql` (samo čitanje, na kraju): 3 lokala (Caffe Bar Demo + dva ranija ostatka), 3 naloga, 3 profila, 2 porudžbine, 6 zahtjeva, 0 fajlova, 0 poruka

## Decisions made
- Navigacija na telefonu: zaglavlje (logo, SR/EN, „Meni“ sa brojem) i cijeli spisak preko ekrana (role=dialog, fokus ostaje unutra, Escape zatvara i vraća fokus, stranica ispod se ne skroluje). Jedan DOM, pa stari AS-038 testovi nisu mijenjani. SR/EN je samo vidljiva oznaka; čitač ekrana čuje puni naziv.
- Broj uz „Porudžbine“: početni sa servera, osvježava se svakih 30 s i pri promjeni stranice (isti upit kao sažetak, bez nove pretplate); na ekranu porudžbina prati pretplatu uživo (događaj `panel-active-orders`).
- Početna: ime lokala kao naslov, tri broja iz postojećeg sažetka (natpisi poruka ostali, npr. „Prosječno vrijeme posluženja (danas)“), grafik Pon–Ned iz postojeće tabele `daily_venue_stats` (samo čitanje, RLS; RPC nema dnevni period) i pet najprodavanijih danas preko postojećeg `stats_product_totals`. Nema novih objekata u bazi. Danas je narandžast, podebljan i piše „danas“; budući dani su bez broja; prazna sedmica i prazan spisak imaju poruku.
- Statistika: ispod 1024 px grafik su redovi (datum, traka, broj), jer se brojevi u 12 stubova na telefonu preklapaju; od 1024 px stubovi. Tekući period je narandžast, podebljan i objašnjen tekstom.
- „Odjavi se“ i „Promijeni lozinku“ ostaju na dnu Početne (kao do sada); „Moj nalog“ je deveta stavka trake.
- Jedna glavna narandžasta radnja po stranici; „Preuzmi PNG“ i „Preuzmi PDF“ su istaknute sporedne (tamni obrub / tamnoplava ispuna).
- Stolovi su mreža kartica; status aktivnosti je riječ + pun/prazan kružić, ne samo boja.
- Zajedničke komponente (kategorije, proizvodi) koriste samo tokene teme; superadmin ostaje taman i čitljiv (snimci F219-admin-*), dugmad su i tamo 44 px.
- Izmijenjeni postojeći testovi: `AS-034` (naslov početne je ime lokala; mock za `HomeTitle` i `HomeWeek`) i `AS-041` e2e (vlasnik sada po dizajnu vidi ime svog lokala; provjera curenja sada traži tuđi lokal na čekanju i dodatni tuđi aktivni lokal, te da nema spiska/kartica superadmina). Ostalo nije mijenjano.

## Out-of-scope work needed
- F220: superadmin, prijava i pomoćne stranice još su tamni. Prva boja pri hladnom učitavanju /nalog je tamna dok se ne utvrdi uloga (fallback `null`).
- Sistemsko dugme „Choose File“ (slika kategorije, logo) prikazuje tekst preglednika; poseban prevedeni natpis bio bi nova izmjena.
- Stranica Proizvodi i njen izbor kategorije i dalje ne prikazuju grupu (Piće/Hrana).
- Dijalozi i dalje imaju skriveni engleski „Close“ na dugmetu X (`components/ui/dialog.tsx`).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: grafik statistike na telefonu i tabletu je vodoravan.
AUTONOMOUS_DECISION: za početnu se prikazuje 5 najprodavanijih (kao na odobrenom ekranu).
AUTONOMOUS_DECISION: za snimke superadmin prikaza korišten privremeni test superadmin, odmah obrisan po id-u; snimljen samo meni test lokala.

## Notes for the next worker
- Za F220: `OwnerFrame` (`components/panel/owner-frame.tsx`) i `components/panel/ui.ts` (PAGE, BTN*, FIELD, SELECT, FILE_INPUT) su gotov obrazac. Layout poziva `OwnerFrame(...)` kao funkciju (ne kao element) da ga jsdom testovi layouta prikažu.
- Kad superadmin pređe na svijetlo, zajedničke komponente se ne diraju; treba `BodyTheme` i okvir. Tada se može staviti svijetla tema na body u root layoutu i ukloniti fallback-ovi.
- e2e testovi koji traže da HTML ne sadrži ime lokala moraju računati na to da vlasnik i zaposleni vide ime svog lokala.
- Privremene skripte ne ostavljati ni u ignorisanom `.vitest` folderu: AS-169 (lint) ih provjerava.
- Dva ranija test lokala (0d5c1324…, b3d52780…) i dalje čekaju potvrdu korisnika; nisu dirani. Caffe Bar Demo nije diran.
