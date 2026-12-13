# F111: Čišćenje .gitignore i praznog e2e testa (FU-7)

**Milestone:** M1 — Temelj
**Estimated worker time:** 15 minutes
**Depends on:** F003
**Follow-up of:** F003 (milestones/M1-scrutiny.md, FU-7)

## Assertion IDs covered
- AS-165

## Follow-up scope (from M1-scrutiny.md)
Implementirati tačno preporuke FU-7 iz `missions/20261212-224210/milestones/M1-scrutiny.md` (pročitati te sekcije u cjelosti).

## Clarified implementation
Naslijeđeno od F003 (features/F003-testing-setup.md, sekcija „Clarified implementation“).

## Definition of done
Naslijeđeno od F003, plus: tvrdnje AS-165 koje su u M1-scrutiny.md bile FAIL sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze.
