# Handoff: F214 — Vlasnik: grupa, prva grupa, prijedlozi kategorija

## Status
COMPLETE

## Assertions covered
AS-198: PASS — vlasnik i superadmin biraju Piće/Hrana pri dodavanju i izmjeni (dva velika radio izbora); unit + e2e (menu_group = hrana u bazi).
AS-200: PASS — izbor prve grupe u podešavanjima vlasnika; unit + e2e (venues.first_menu_group = hrana). Otvaranje te grupe na meniju gosta je F216.
AS-206: PASS — prijedlozi iz design-decisions; dodir popunjava naziv, grupu i sliku; postojeći nazivi se ne nude (bez razlike velikih slova i kvačica, „Deserti“ pokriva „Dezerti“); sve ostaje izmjenljivo; unit + e2e.
AS-063: PASS — kreiranje sa nazivom i dalje radi (stari unit i e2e AS-063 i AS-054 prolaze).
AS-066: PASS — spisak vlasnika grupisan (prva grupa gore), strelice pomjeraju unutar grupe i snimaju redosljed kako je prikazan; e2e AS-066 (vlasnik i gost) prolazi.
AS-068: PASS — galerija u dijalogu slike i pri novoj kategoriji; pice.webp se zove „Pizze“ (ključ, fajl i sačuvane adrese isti); e2e AS-068 i SQL lista prolaze.
AS-067: PASS — poslije izgubljenog odgovora čita se image_url iz baze; ako pokazuje na otpremljenu putanju, to je uspjeh i lista se osvježi, inače greška bez brisanja; unit testovi, e2e AS-067 prolazi.

## Files changed
src/lib/menu/suggestions.ts (novo)
src/lib/menu/categories.ts
src/lib/menu/category-image-client.ts
src/lib/menu/gallery.ts
src/lib/venue/settings.ts
src/components/panel/group-picker.tsx (novo)
src/components/panel/gallery-grid.tsx (novo)
src/components/panel/new-category-fields.tsx (novo)
src/components/panel/use-category-upload.ts (novo)
src/components/panel/categories-manager.tsx
src/components/panel/categories-panel.tsx
src/components/panel/categories-section.tsx
src/components/panel/venue-settings-form.tsx
src/components/panel/venue-settings-section.tsx
src/components/admin/admin-categories-panel.tsx
src/components/admin/venue-menu-section.tsx
src/app/panel/kategorije/actions.ts
src/app/admin/lokali/[id]/meni/actions.ts
messages/sr.json, messages/en.json
tests/unit/AS-198-AS-206-category-groups-ui.test.tsx (novo)
tests/unit/AS-063-AS-198-AS-200-AS-067-F214-logic.test.ts (novo)
tests/e2e/AS-198-AS-200-AS-206-owner-groups.spec.ts (novo)
tests/unit/AS-054-menu-section.test.tsx, AS-063-categories-section.test.tsx, AS-067-categories-panel.test.tsx, AS-119-category-image-crop.test.tsx
missions/20261212-224210/handoffs/evidence/F214-*.png
missions/20261212-224210/handoffs/F214-handoff.md

## Commands run
`npm test` podijeljeno: 235 offline fajlova (`--fileParallelism --maxWorkers=3`) i 60 živih (serijski, tri dijela), pa `vitest run --merge-reports --coverage` (0) — 294 fajla prošla, 1 preskočen; 2221 test prošao, 2 preskočena; pokrivenost 95,85 / 93,15 / 94,8 / 96,82 %
Novi testovi sa starim `src` i `messages` (1) — logički 5 od 6 pada; UI fajl se ne učitava (nema modula prijedloga)
`npm run lint` (0; 2 upozorenja iz starog `.vitest/cov-live`), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test` F214, AS-054, AS-063, AS-066, AS-067, AS-068, AS-155 `--workers=1 --project=desktop-chromium` na lokalnom buildu (0 poslije popravke; prvi prolaz F214 pao jer je skriveni radio presretao klik)
Playwright skripta za snimke 375/768/1280 (vlasnik i superadmin) (0) — bez horizontalnog skrolovanja, kontrole najmanje 44 px; test podaci obrisani po id-u, skripta uklonjena
`git push origin main` (0) — fd242674e74ef1349f1b2fbf99d8c5055bd8f7e8
GitHub javni REST API na fd24267: CI success (verify, e2e), Deploy smoke success, Perf (LCP) success; `/api/version` = fd242674e74ef1349f1b2fbf99d8c5055bd8f7e8
MCP `execute_sql` (samo čitanje, na kraju): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka; demo kategorije nepromijenjene, first_menu_group pice

## Decisions made
- Grupa, slika i prva grupa šalju se samo kad se razlikuju od podrazumijevanog/sačuvanog; baza daje „pice“. Zato stari testovi ponašanja ostaju isti, a izmjena naziva ne prepisuje grupu.
- Nova kategorija uzima sliku samo iz galerije (server prima ključ i sam pravi putanju); sopstvena slika se otprema poslije, kao i ranije. Početna grupa u dijalogu je prva grupa lokala.
- Spisak je uvijek pod naslovom grupe (i kad postoji samo jedna), da vlasnik vidi gdje je kategorija. Snimanje redosljeda šalje prvo prvu grupu pa drugu.
- Kategorija bez slike dobija ikonicu grupe (čaša / pribor) samo u panelu; meni gosta nije mijenjan.
- Kontrole u dijalozima kategorija i na stranici podešavanja podignute na 44 px; uklonjen mali X (28 px) u tim dijalozima (ostaju „Otkaži“/„Odustani“ i Escape). Krug „Pregled dugmeta“ (36 px) nije kontrola.
- Samo tokeni teme, bez čvrstih boja (i `text-amber-700` zamijenjen tokenom), pa F219/F220 samo mijenjaju temu.
- Izmijenjeni postojeći testovi: AS-054, AS-063-section, AS-067-panel — dodat lažni `useRouter` (panel sada osvježava listu); AS-119-crop — očekivana klasa sličice je okrugla (kvadratni okvir isti). Provjere ponašanja nisu slabljene.

## Out-of-scope work needed
- F216: meni gosta još prikazuje jednu listu po `position`; dugmad PIĆE/HRANA i `venue_first_menu_group` tek dolaze. Dok se ne uradi (i dok vlasnik ne pomjeri neku kategoriju), gost može vidjeti grupe izmiješane, iako su u panelu grupisane (u demo lokalu je „Čaj“ na kraju liste).
- F219/F220: bočni meni, dugme „Meni“ i jezička dugmad u panelima još su manji od 44 px (vlasnik), a tema je tamna.
- Stranica Proizvodi i njen izbor kategorije ne prikazuju grupu.
- Dugme za izbor fajla prikazuje tekst preglednika („Choose File“) jer je to sistemska kontrola.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: „Deserti“ se računa kao već dodat „Dezerti“ (demo i galerija koriste „Deserti“).
AUTONOMOUS_DECISION: nazivi prijedloga su na srpskom i u engleskom panelu, jer je meni gosta srpski.
AUTONOMOUS_DECISION: za snimke superadmin prikaza korišten privremeni test superadmin na produkciji (nasumična lozinka), odmah obrisan po id-u.

## Notes for the next worker
- Prvi, neuspjeli e2e prolaz istekao je i ostavio test lokal `test-e2e-f214 …` i njegov nalog; obrisani po id-u i provjereno. Istek vremena testa može preskočiti `finally`.
- `categories-section` čita prvu grupu ugniježđeno (`venues(first_menu_group)`), bez posebnog upita.
- `GroupPicker`/`GroupIcon` (`@/components/panel/group-picker`) i `GalleryGrid` mogu se ponovo koristiti.
- MCP alati: execute_sql.
