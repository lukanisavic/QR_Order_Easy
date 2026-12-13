# F123: Rollback greške, ograničenje registracije, dijeljeni throttle prijave (M2 scrutiny 2. prolaz, FU-3)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F122
**Follow-up of:** F013 (missions/20261212-224210/milestones/M2-scrutiny.md — drugi prolaz, FU-3)

## Assertion IDs covered
- AS-024
- AS-025
- AS-032

## Follow-up scope (from M2-scrutiny.md, 2. prolaz)
Implementirati preporuke FU-3 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati follow-up sekciju i redove tabele za navedene tvrdnje u cjelosti).

### Odluka orkestratora
Dijeljeno skladište za throttle: tabela u Supabase (pristup samo kroz security definer funkciju ili service ključ, čišćenje starih redova) — bez novih eksternih servisa. Brojati po (identifikator + IP), uz širi limit po IP-u, da se poznato korisničko ime ne može lako zaključati.

## Clarified implementation
Naslijeđeno od F013 (features/F013-*.md, sekcija „Clarified implementation“, i clarifications/F013-clarification.md).

## Definition of done
Naslijeđeno od F013, plus: svaka tvrdnja koja je u M2-scrutiny.md (2. prolaz) bila FAIL sada ima test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e koje dodaš/mijenjaš pokrenuto lokalno. GitHub Actions run na HEAD-u zelen za OBA joba (verify, e2e), provjereno preko API-ja.
