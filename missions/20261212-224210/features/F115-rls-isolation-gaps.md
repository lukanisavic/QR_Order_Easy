# F115: Popunjavanje rupa u testovima izolacije (FU-3)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F114
**Follow-up of:** F012 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-3)

## Assertion IDs covered
- AS-058
- AS-059
- AS-057
- AS-062
- AS-081

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-3 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F012 (features/F012-*.md, sekcija „Clarified implementation“, i clarifications/F012-clarification.md).

## Definition of done
Naslijeđeno od F012, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).

## Dodatno — revizija ranijih handoff-ova (orkestrator)
- Živi AS-057 testovi povremeno prelaze 30 s pod punim opterećenjem (F015, F019 handoff). Učiniti ih stabilnim (brži seed/čišćenje, ili veći timeout samo za te suite) — 3 uzastopna puna `npm test` prolaza bez timeout-a.

## Dodatno — CI stabilnost (orkestrator, nakon F114)
- e2e job je pao na koraku `supabase/setup-cli@v1` sa „rate limit exceeded“ (run 49087255065) prije pokretanja koda. Popraviti u `.github/workflows/ci.yml`: zakucati konkretnu verziju CLI-ja (`with: version: <verzija>`, provjeriti aktuelnu web-pretragom) i proslijediti `github-token: ${{ secrets.GITHUB_TOKEN }}` ako akcija to podržava, u OBA joba. Done: GitHub Actions run na HEAD-u je zelen za verify i e2e.
