# F113: CI ponovo zelen sa pravom bazom (FU-1)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F019
**Follow-up of:** F012 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-1)

## Assertion IDs covered
- AS-057
- AS-058
- AS-059
- AS-062
- AS-081
- AS-024
- AS-029
- AS-162

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-1 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).

### Odluka orkestratora (ZERO_QUESTIONS)
GitHub token nije dostupan (nema `gh`, nema tokena u .env), pa se GitHub Actions secrets ne mogu postaviti. Zato CI koristi **lokalni Supabase stack**: `supabase/setup-cli` akcija + `supabase start` + `supabase db reset` (primijeni sve migracije iz `supabase/migrations`), i URL/ključeve iz `supabase status -o env` proslijedi u `verify` i `e2e` jobove. Superadmin i ostali potrebni podaci se kreiraju seed skriptom/test setupom za lokalnu bazu. Živa produkciona baza se NE koristi iz CI-ja. Web-pretragom provjeriti aktuelnu verziju `supabase/setup-cli` i način dobijanja ključeva (publishable/secret) iz lokalnog stacka. Provjeriti status CI-ja preko javnog GitHub API-ja (curl) nakon push-a; push na main je dozvoljen kao i u ranijim feature-ima.

## Clarified implementation
Naslijeđeno od F012 (features/F012-*.md, sekcija „Clarified implementation“, i clarifications/F012-clarification.md).

## Definition of done
Naslijeđeno od F012, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).
