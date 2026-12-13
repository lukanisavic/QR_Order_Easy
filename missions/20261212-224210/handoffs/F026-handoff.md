# Handoff: F026 — Lista proba koje ističu za 7 dana

## Status
COMPLETE

## Assertions covered
AS-053: PASS — unit (logika, sekcija: lista, prazno, greška, uloga) + Playwright e2e (desktop i pixel-7); CI potvrđen (vidi Notes)

## Files changed
src/lib/admin/trial-expiring.ts
src/components/admin/trial-expiring.tsx
src/app/admin/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-053-trial-expiring-logic.test.ts
tests/unit/AS-053-trial-expiring-section.test.tsx
tests/unit/AS-034-area-pages.test.tsx
tests/e2e/AS-053.spec.ts
missions/20261212-224210/handoffs/F026-handoff.md

## Commands run
`npm test` (0; 60 fajlova, svi prošli nakon popravke AS-034 mocka)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-053.spec.ts` (0, 2 passed)

## Decisions made
- Server komponenta na /admin iznad liste lokala; čista logika u src/lib/admin/trial-expiring.ts (prozor od danas do +7 dana po Europe/Podgorica, sortirano po datumu isteka, pa po nazivu).
- Po FUNKCIONALNE-ODLUKE #14 lista uključuje i lokale sa statusom active čiji paid_until pada u prozor (oznaka "Plaćeno do"). Istekle probe se ne prikazuju.
- Nema izmjena baze/RLS; nema MCP korišćenja. Samo čitanje, pa nema dijaloga/akcija.
- Manuelni scenario: 1) prijava kao superadmin, 2) /admin pokazuje sekciju "Ističe u narednih 7 dana", 3) lokal sa probom za 2 dana je iznad lokala sa probom za 5 dana, lokal sa 25 dana nije u listi (potvrđeno e2e).

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: uključen i paid_until prozor (odluka #14) jer lista "ističe za 7 dana" treba da ih obuhvati.

## Notes for the next worker
AS-034-area-pages test mora mockirati nove admin komponente koje koriste server-only.
