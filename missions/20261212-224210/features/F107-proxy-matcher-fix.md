# F107: Popravka proxy filtera i no-cache zaglavlja (M1 scrutiny FU-1)

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F004
**Follow-up of:** F004 (milestones/M1-scrutiny.md, FU-1)

## Assertion IDs covered
- AS-036

## Follow-up scope (from M1-scrutiny.md)
Implementirati tačno preporuke FU-1 iz `missions/20261212-224210/milestones/M1-scrutiny.md` (pročitati te sekcije u cjelosti).

## Clarified implementation
Naslijeđeno od F004 (features/F004-supabase-clients.md, sekcija „Clarified implementation“).

## Definition of done
Naslijeđeno od F004, plus: tvrdnje AS-036 koje su u M1-scrutiny.md bile FAIL sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze.
