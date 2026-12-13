# F120: Ojačavanje registracije (FU-8)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 15 minutes
**Depends on:** F113
**Follow-up of:** F013 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-8)

## Assertion IDs covered
- AS-024
- AS-025
- AS-026
- AS-027

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-8 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F013 (features/F013-*.md, sekcija „Clarified implementation“, i clarifications/F013-clarification.md).

## Definition of done
Naslijeđeno od F013, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).

## Dodatno — revizija ranijih handoff-ova (orkestrator)
- (F013/F015 handoff) Nema linka sa /prijava na /registracija i obrnuto. Dodati oba linka (sr/en) sa testom.
- (F008 handoff) Skripta `db:types` nikad nije isprobana. Pokrenuti je (SUPABASE_ACCESS_TOKEN iz .env), potvrditi da generisani tipovi odgovaraju šemi i commit-ovati ih ako se razlikuju.
