# F118: Dokaz da promjena lozinke radi (FU-6)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F113
**Follow-up of:** F018 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-6)

## Assertion IDs covered
- AS-161

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-6 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F018 (features/F018-*.md, sekcija „Clarified implementation“, i clarifications/F018-clarification.md).

## Definition of done
Naslijeđeno od F018, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).

## Dodatno — revizija ranijih handoff-ova (orkestrator)
- (F018 handoff) Playwright e2e za promjenu lozinke — sada izvodljiv na lokalnoj bazi u CI-ju (ovo je i dio FU-6).
