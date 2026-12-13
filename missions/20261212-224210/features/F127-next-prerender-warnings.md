# F127: Next.js upozorenja pri prerenderu (M2 UX opservacija 1)

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F020
**Follow-up of:** F016 (missions/20261212-224210/milestones/M2-ux.md, opservacija 1)

## Assertion IDs covered
- AS-169
- AS-030

## Follow-up scope
Dev server ispisuje ~197 upozorenja („1 Issue“ bedž): `/prijava` čita URL query van `<Suspense>`; `/panel`, `/osoblje`, `/admin`, `/na-cekanju`, `/iskljucen` čitaju `Date.now()` tokom prerendera. Popraviti po aktuelnoj Next.js preporuci (web-pretragom provjeriti za verziju iz tech-decisions): query čitati unutar `<Suspense>`, `Date.now()` iza `connection()` unutar Suspense granice. Bez promjene ponašanja. Dodati provjeru (test ili CI korak) da `next build` i dev render ovih ruta ne ispisuju ova upozorenja.

## Clarified implementation
Naslijeđeno od F016/F015.

## Definition of done
Nula upozorenja ovog tipa na tim rutama u dev i build izlazu; postojeći e2e prolaze; lint, typecheck, test (≥90%), build prolaze; CI zelen za oba joba.
