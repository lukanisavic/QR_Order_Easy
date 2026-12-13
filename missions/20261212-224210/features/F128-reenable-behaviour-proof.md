# F128: Dokaz da lokal radi poslije ponovnog uključivanja (M3 scrutiny, follow-up #1)

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F026
**Follow-up of:** F023 (missions/20261212-224210/milestones/M3-scrutiny.md, follow-up #1)

## Assertion IDs covered
- AS-048

## Follow-up scope (from M3-scrutiny.md)
Implementirati preporuku #1 iz `missions/20261212-224210/milestones/M3-scrutiny.md` (sekcija „Recommended follow-up features“, i redovi tabele za navedene tvrdnje) u cjelosti.

Dio sa QR tokenom gosta (prije/tokom/poslije isključivanja) NE radi se ovdje — orkestrator ga upisuje u F040/F088 (M5/M9). Ovdje: vlasnik se prijavljuje kroz UI poslije ponovnog uključivanja, dolazi na /panel, i SA SVOJIM tokenom (ne service ključem) čita kategorije, proizvode i stolove; tokom isključenja ide na /iskljucen i RLS čitanja vraćaju ništa.

## Clarified implementation
Naslijeđeno od F023 (features/F023-*.md, sekcija „Clarified implementation“, i clarifications/F023-clarification.md).

## Definition of done
Naslijeđeno od F023, plus: tvrdnje koje su u M3-scrutiny.md bile FAIL ili „pass with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba, provjereno preko API-ja.
