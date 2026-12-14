# F137: Redosljed kategorija u jednoj transakciji i svjež broj proizvoda (M4 scrutiny, follow-up #4+5)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F136
**Follow-up of:** F029 (missions/20261212-224210/milestones/M4-scrutiny.md, follow-up #4+5)

## Assertion IDs covered
- AS-066
- AS-181

## Follow-up scope (from M4-scrutiny.md)
Implementirati follow-up #4+5 iz `missions/20261212-224210/milestones/M4-scrutiny.md` u cjelosti (sekcija sa preporukama i redovi tabele za navedene tvrdnje).

#4: promjena redosljeda kao jedna atomska operacija (npr. RPC funkcija SECURITY INVOKER koja poštuje RLS, ili jedan upsert), plus tie-breaker u svim listama (position, pa created_at/id). #5: broj proizvoda u dijalogu za brisanje kategorije čitati svježe kad se dijalog otvori. Preimenovati pogrešno nazvane test_AS_181_* testove za čišćenje slika.

## Clarified implementation
Naslijeđeno od F029 (features/F029-*.md, sekcija „Clarified implementation“, i clarifications/F029-clarification.md).

## Definition of done
Naslijeđeno od F029, plus: tvrdnje koje su u M4-scrutiny.md bile FAIL ili „passing with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.
