# F130: Odjava vlasnika sa svih uređaja poslije admin promjene lozinke (M3 scrutiny, follow-up #3)

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F129
**Follow-up of:** F025 (missions/20261212-224210/milestones/M3-scrutiny.md, follow-up #3)

## Assertion IDs covered
- AS-040

## Follow-up scope (from M3-scrutiny.md)
Implementirati preporuku #3 iz `missions/20261212-224210/milestones/M3-scrutiny.md` (sekcija „Recommended follow-up features“, i redovi tabele za navedene tvrdnje) u cjelosti.

Zamjenjuje stavku „(F025) opoziv sesija“ u F124 — tamo je više ne raditi. Aktuelni Supabase način opoziva sesija drugog korisnika provjeriti web-pretragom.

## Clarified implementation
Naslijeđeno od F025 (features/F025-*.md, sekcija „Clarified implementation“, i clarifications/F025-clarification.md).

## Definition of done
Naslijeđeno od F025, plus: tvrdnje koje su u M3-scrutiny.md bile FAIL ili „pass with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba, provjereno preko API-ja.
