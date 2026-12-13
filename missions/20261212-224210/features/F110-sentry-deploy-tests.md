# F110: Pravi testovi za Sentry i objavu na Vercel (FU-4 + FU-5)

**Milestone:** M1 — Temelj
**Estimated worker time:** 45 minutes
**Depends on:** F007
**Follow-up of:** F007 (milestones/M1-scrutiny.md, FU-4, FU-5)

## Assertion IDs covered
- AS-167
- AS-168

## Follow-up scope (from M1-scrutiny.md)
Implementirati tačno preporuke FU-4, FU-5 iz `missions/20261212-224210/milestones/M1-scrutiny.md` (pročitati te sekcije u cjelosti).

## Clarified implementation
Naslijeđeno od F007 (features/F007-vercel-deploy.md, sekcija „Clarified implementation“).

## Definition of done
Naslijeđeno od F007, plus: tvrdnje AS-167, AS-168 koje su u M1-scrutiny.md bile FAIL sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze.
