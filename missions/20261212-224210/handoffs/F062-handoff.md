# Handoff: F062 — Vlasnik vidi porudžbine i ko je radio

## Status
COMPLETE

## Assertions covered
AS-138: PASS — vlasnik na /panel/porudzbine dobija sva četiri ekrana (aktivne, stolovi, istorija, proizvodi) kroz iste komponente i Server Actions; unit (navigacija, ljuska, provjera uloge "panel", jedan provider, bez dupliranog prekidača jezika), živa baza (vlasnik drugog lokala ne vidi ništa; vlasnik pomjera porudžbine samo u svom lokalu), e2e (4 taba, bočna navigacija ostaje, zaposleni preusmjeren sa sve 4 nove stranice na /osoblje, porudžbine nepromijenjene)
AS-139: PASS — ime ko je prihvatio (aktivne i istorija) i ko je poslužio (istorija) iz snimljenih kolona; živi test sa dva različita zaposlena (Ana prihvata, Boris poslužuje) na pravim vrijednostima iz baze, preimenovanje zaposlenog ne mijenja snimljeno ime; bez imena se vidi "nepoznato"; e2e na 375 px bez horizontalnog klizanja
AS-079: PASS — ispravke iz F061: not_found osvježava listu; učitavanje započeto prije izmjene ne prepisuje novije stanje (tests/unit/AS-079-AS-080-products-list-races.test.tsx)
AS-080: PASS — isto, vraćanje na "ima" ostaje tačno uz trku učitavanja

## Files changed
src/lib/staff/nav.ts
src/components/staff/staff-nav.tsx
src/components/staff/staff-shell.tsx
src/app/osoblje/layout-content.tsx
src/app/osoblje/actions.ts
src/app/panel/porudzbine/layout.tsx
src/app/panel/porudzbine/page.tsx
src/app/panel/porudzbine/stolovi/page.tsx
src/app/panel/porudzbine/istorija/page.tsx
src/app/panel/porudzbine/proizvodi/page.tsx
src/components/staff/active-orders.tsx
src/components/staff/staff-tables.tsx
src/components/staff/staff-history.tsx
src/components/staff/staff-products.tsx
src/components/staff/order-board.tsx
src/components/staff/history-list.tsx
src/components/staff/products-list.tsx
src/lib/staff/orders.ts
src/lib/staff/orders-query.ts
src/lib/staff/history-query.ts
src/lib/staff/history.ts
messages/sr.json
messages/en.json
tests/unit/AS-138-AS-139-owner-orders.test.tsx
tests/unit/AS-138-AS-139-owner-orders-live.test.ts
tests/unit/AS-079-AS-080-products-list-races.test.tsx
tests/e2e/AS-138-AS-139-owner-orders.spec.ts
missions/20261212-224210/handoffs/evidence/F062-owner-active-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F062-owner-history-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F062-owner-history-375-desktop-chromium.png
missions/20261212-224210/handoffs/F062-handoff.md

## Commands run
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm run test` = `vitest run --coverage` (0) — 163 files, 1234 tests passed; coverage lines 95.59, branches 91.2
`npx playwright test tests/e2e/AS-138-AS-139-owner-orders.spec.ts --project=desktop-chromium` (0)
MCP: nije korišten (registry za ovaj feature: none); baza provjerena živim testovima.

## Decisions made
- Jedna zajednička ljuska `StaffShell` (tabovi, zvuk, jedan StaffOrdersProvider) koju koriste /osoblje i /panel/porudzbine; provider živi u layoutu pod /panel/porudzbine pa preživljava promjenu taba. Bez kopiranja koda.
- Server komponente ekrana dobile prop `area` (podrazumijevano "osoblje"); stranice vlasnika koriste PageGuard area="panel", a ekrani requireRole("panel").
- Za vlasnika ljuska ne dupla prekidač jezika i "Moj nalog" (već ih ima panel); tabovi su podesivi preko `staffNav(base)`.
- Imena se prikazuju samo uz `showWho` (vlasnik); čitaju se iz accepted_by_name/served_by_name; prazno -> "nepoznato". `accepted_by_name` se u StaffOrder dodaje samo kad je kolona pročitana (ne mijenja ostale testove).
- products-list: brojač događaja + mapa izmjena; učitavanje koje je počelo prije izmjene zadržava novije lokalno stanje; not_found pokreće ponovno učitavanje.
- OsobljeLayoutContent poziva StaffShell kao funkciju (ne kao element) da test AS-162 i dalje vidi izrenderiran sadržaj.
- Akcije revalidiraju i /panel/porudzbine (i /proizvodi).
- Pixel-7 projekat pokreće samo "guest" specifikacije, pa je 375 px provjera urađena unutar desktop testa (setViewportSize).

## Out-of-scope work needed
- Nema.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: "nepoznato" kao oznaka kad nema snimljenog imena (spec traži jasnu oznaku, tekst nije propisan).

## Notes for the next worker
- Manuelni scenarij (izvršen preko e2e na lokalnom serveru): 1) prijava vlasnika, otvoriti Porudžbine, vidi se "Prihvatio: Ana Anić"; 2) Istorija pokazuje "Prihvatio: Ana Anić · Poslužio: Boris Borić"; 3) prijavljen zaposleni na /panel/porudzbine biva vraćen na /osoblje.
- Screenshotovi: missions/20261212-224210/handoffs/evidence/F062-*.png.
