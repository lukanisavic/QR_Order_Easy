# F129: Pravila prelaza statusa lokala (isključi/uključi/plaćeno) (M3 scrutiny, follow-up #2)

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 45 minutes
**Depends on:** F128
**Follow-up of:** F023 (missions/20261212-224210/milestones/M3-scrutiny.md, follow-up #2)

## Assertion IDs covered
- AS-049
- AS-046

## Follow-up scope (from M3-scrutiny.md)
Implementirati preporuku #2 iz `missions/20261212-224210/milestones/M3-scrutiny.md` (sekcija „Recommended follow-up features“, i redovi tabele za navedene tvrdnje) u cjelosti.

Datum „danas“ računati u Europe/Podgorica. Ovo pokriva i napomenu iz F104 o isteklom paid_until/trial_ends_at za ponovno uključivanje; F104 zadržava prikaz/upozorenje na kartici.

## Clarified implementation
Naslijeđeno od F023 (features/F023-*.md, sekcija „Clarified implementation“, i clarifications/F023-clarification.md).

## Definition of done
Naslijeđeno od F023, plus: tvrdnje koje su u M3-scrutiny.md bile FAIL ili „pass with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba, provjereno preko API-ja.
