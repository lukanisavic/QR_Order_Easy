# F135: Ispravna orijentacija QR koda u PDF-u i test teksta kartice (M4 scrutiny, follow-up #2)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F134
**Follow-up of:** F037 (missions/20261212-224210/milestones/M4-scrutiny.md, follow-up #2)

## Assertion IDs covered
- AS-090
- AS-091

## Follow-up scope (from M4-scrutiny.md)
Implementirati follow-up #2 iz `missions/20261212-224210/milestones/M4-scrutiny.md` u cjelosti (sekcija sa preporukama i redovi tabele za navedene tvrdnje).

Test mora pročitati generisani PDF: izvući tekst (provjeriti da je izmijenjeni tekst kartice i naziv stola tu) i rasterizovati/dekodirati QR tako da bi zamijenjeni redovi/kolone (ogledalo) pali. Npr. uporediti matricu modula iz PDF-a sa `QRCode.create(url).modules` u ispravnoj orijentaciji.

## Clarified implementation
Naslijeđeno od F037 (features/F037-*.md, sekcija „Clarified implementation“, i clarifications/F037-clarification.md).

## Definition of done
Naslijeđeno od F037, plus: tvrdnje koje su u M4-scrutiny.md bile FAIL ili „passing with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.
