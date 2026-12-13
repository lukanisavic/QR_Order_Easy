# F108: GitHub Actions provjera + AS-169 test koji pokreće build (FU-2)

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F106
**Follow-up of:** F106 (milestones/M1-scrutiny.md, FU-2)

## Assertion IDs covered
- AS-169

## Follow-up scope (from M1-scrutiny.md)
Implementirati tačno preporuke FU-2 iz `missions/20261212-224210/milestones/M1-scrutiny.md` (pročitati te sekcije u cjelosti).

## Clarified implementation
Naslijeđeno od F106 (features/F106-npm-install-clean.md, sekcija „Clarified implementation“).

## Definition of done
Naslijeđeno od F106, plus: tvrdnje AS-169 koje su u M1-scrutiny.md bile FAIL sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze.
