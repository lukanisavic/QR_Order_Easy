# F131: Test curenja pri redirectu unutar Suspense i zaštita po stranici (M3 scrutiny, follow-up #5)

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 45 minutes
**Depends on:** F130
**Follow-up of:** F127 (missions/20261212-224210/milestones/M3-scrutiny.md, follow-up #5)

## Assertion IDs covered
- AS-037
- AS-169
- AS-038

## Follow-up scope (from M3-scrutiny.md)
Implementirati preporuku #5 iz `missions/20261212-224210/milestones/M3-scrutiny.md` (sekcija „Recommended follow-up features“, i redovi tabele za navedene tvrdnje) u cjelosti.

Pravilo za cijeli projekat: svaka stranica pod /panel, /osoblje i /admin koja učitava podatke sama poziva requireRole (ne oslanja se samo na layout). Uvesti provjeru koja to forsira (lint pravilo ili test koji prolazi kroz sve page.tsx fajlove).

## Clarified implementation
Naslijeđeno od F127 (features/F127-*.md, sekcija „Clarified implementation“, i clarifications/F127-clarification.md).

## Definition of done
Naslijeđeno od F127, plus: tvrdnje koje su u M3-scrutiny.md bile FAIL ili „pass with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba, provjereno preko API-ja.
