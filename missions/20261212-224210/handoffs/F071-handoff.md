# Handoff: F071 — Početna strana vlasnika (sažetak)

## Status
COMPLETE

## Assertions covered
AS-154: PASS — kartice danas / aktivne sada / prosječno vrijeme posluženja + brzi linkovi; unit (UI, loader grane greške) i živi test (tuđi lokal nije izložen)

## Files changed
src/app/panel/page.tsx
src/components/panel/home-summary.tsx
src/lib/panel/home-summary.ts
messages/sr.json
messages/en.json
tests/unit/AS-154-owner-home-summary-ui.test.tsx
tests/unit/AS-154-owner-home-summary-live.test.ts
tests/unit/AS-034-area-pages.test.tsx (dodat mock nove sekcije)

## Commands run
`npx vitest run tests/unit/AS-154 tests/unit/AS-034 tests/unit/AS-037` (0)
`npm test` (0) — pokrivenost grana 92.07% (prag 90%)
`npm run typecheck` (0)
`npx eslint src tests` (0)

## Decisions made
- Danas i prosječno vrijeme dolaze iz loadOwnerStats (F069/F070, dnevne tabele); bez dupliranja upita. "Aktivne sada" je živi count (head) nad orders za taj lokal i ACTIVE_STATUSES jer dnevne tabele sadrže samo završene porudžbine; to nije statistika.
- Stranica zadržava h1 i dugme Odjava (AS-034); sažetak je u Suspense sa skeletonom. Greška: role=alert. Prazno: poruka + linkovi na porudžbine i meni.
- Playwright tok nije dodan (nije novi gost spec; REQUIRED_SPECS se ne mijenja); pokriveno unit + živim testom.
- Manuelni scenario: 1) prijava kao vlasnik -> /panel; 2) vide se tri kartice; 3) klik "Idi na porudžbine" vodi na /panel/porudzbine. Nije izvršen u browseru (samo testovi).

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: aktivne porudžbine se čitaju direktno iz orders (count) jer dnevne tabele ne sadrže aktivne.

## Notes for the next worker
Test venue/korisnici: prefiks "Test F071" / test-f071-*, brišu se u afterAll. Supabase MCP nije korišten.
