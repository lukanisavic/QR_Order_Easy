# F116: Testovi pravog gate-a (na čekanju/odbijen/isključen) (FU-4)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F114
**Follow-up of:** F017 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-4)

## Assertion IDs covered
- AS-029
- AS-039
- AS-045

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-4 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F017 (features/F017-*.md, sekcija „Clarified implementation“, i clarifications/F017-clarification.md).

## Definition of done
Naslijeđeno od F017, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).

## Dodatno — revizija ranijih handoff-ova (orkestrator)
- (F016 handoff) Zaposleni čiji lokal nije aktivan dolazi na /na-cekanju gdje je tekst namijenjen vlasniku. Prikazati poseban tekst za zaposlenog (npr. „Lokal još nije aktivan. Obratite se vlasniku.“) na srpskom i engleskom, sa testom.
- (F017 handoff) Playwright tok sa stvarno isključenim lokalom — u CI sada postoji lokalna baza, pa fixture može postaviti status preko admin klijenta.
