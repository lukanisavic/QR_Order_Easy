# F136: Nepromjenjiv token stola i obavezan SITE_URL (M4 scrutiny, follow-up #3)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F135
**Follow-up of:** F035 (missions/20261212-224210/milestones/M4-scrutiny.md, follow-up #3)

## Assertion IDs covered
- AS-086
- AS-085
- AS-096

## Follow-up scope (from M4-scrutiny.md)
Implementirati follow-up #3 iz `missions/20261212-224210/milestones/M4-scrutiny.md` u cjelosti (sekcija sa preporukama i redovi tabele za navedene tvrdnje).

DB trigger: `tables.token` se ne može mijenjati poslije kreiranja (osim service role ako je baš potrebno). Format tokena u bazi uskladiti sa aplikacijom (postojeći 64-hex tokeni ostaju važeći — ne mijenjati postojeće redove). Bez `NEXT_PUBLIC_SITE_URL` build/start glasno pada (ne relativna adresa u QR-u). Test koji dekodira QR prikazan na ekranu. Novu migraciju primijeniti i na živu bazu; ažurirati scripts/ci-rls-mutation.sh ako treba.

## Clarified implementation
Naslijeđeno od F035 (features/F035-*.md, sekcija „Clarified implementation“, i clarifications/F035-clarification.md).

## Definition of done
Naslijeđeno od F035, plus: tvrdnje koje su u M4-scrutiny.md bile FAIL ili „passing with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.
