# F114: Status lokala u RLS pravilima (fail closed) (FU-2)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F113
**Follow-up of:** F011 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-2)

## Assertion IDs covered
- AS-039
- AS-029
- AS-045
- AS-057
- AS-058
- AS-059

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-2 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F011 (features/F011-*.md, sekcija „Clarified implementation“, i clarifications/F011-clarification.md).

## Definition of done
Naslijeđeno od F011, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).
