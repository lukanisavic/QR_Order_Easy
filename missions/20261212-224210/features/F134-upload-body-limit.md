# F134: Upload slike do 5 MB (limit Server Action tijela) (M4 scrutiny, follow-up #1)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F101
**Follow-up of:** F030 (missions/20261212-224210/milestones/M4-scrutiny.md, follow-up #1)

## Assertion IDs covered
- AS-067
- AS-069

## Follow-up scope (from M4-scrutiny.md)
Implementirati follow-up #1 iz `missions/20261212-224210/milestones/M4-scrutiny.md` u cjelosti (sekcija sa preporukama i redovi tabele za navedene tvrdnje).

Web-pretragom potvrditi aktuelni naziv opcije za verziju Next.js iz projekta. Limit postaviti malo iznad 5 MB (zbog multipart zaglavlja), a server i dalje odbija fajlove >5 MB sa srpskom porukom. e2e: upload ~4,9 MB uspijeva, ~5,1 MB dobija poruku o veličini (ne generičku grešku).

## Clarified implementation
Naslijeđeno od F030 (features/F030-*.md, sekcija „Clarified implementation“, i clarifications/F030-clarification.md).

## Definition of done
Naslijeđeno od F030, plus: tvrdnje koje su u M4-scrutiny.md bile FAIL ili „passing with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.
