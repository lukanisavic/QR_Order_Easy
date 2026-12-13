# F132: Pretraga i lista lokala na serveru (paging, đ/dj, razmaci) (M3 scrutiny, follow-up #6)

**Milestone:** M9 — Završna provjera i objava
**Estimated worker time:** 45 minutes
**Depends on:** F112
**Follow-up of:** F021 (missions/20261212-224210/milestones/M3-scrutiny.md, follow-up #6)

## Assertion IDs covered
- AS-041
- AS-056
- AS-053
- AS-044

## Follow-up scope (from M3-scrutiny.md)
Implementirati preporuku #6 iz `missions/20261212-224210/milestones/M3-scrutiny.md` (sekcija „Recommended follow-up features“, i redovi tabele za navedene tvrdnje) u cjelosti.

Uključiti i AS-044 napomenu: kraj probe kao kraj dana po Europe/Podgorica (ne 30×24h UTC).

## Clarified implementation
Naslijeđeno od F021 (features/F021-*.md, sekcija „Clarified implementation“, i clarifications/F021-clarification.md).

## Definition of done
Naslijeđeno od F021, plus: tvrdnje koje su u M3-scrutiny.md bile FAIL ili „pass with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba, provjereno preko API-ja.

## Napomena orkestratora (M3 UX)
Pretraga: „d“ mora pronaći „đ“ (npr. „durda“ → „Đurđa“), uz postojeće „dj“.
