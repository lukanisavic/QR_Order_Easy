# F121: Testovi premještanja reda koje zaustavlja samo RLS (M2 scrutiny 2. prolaz, FU-1)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F120
**Follow-up of:** F012 (missions/20261212-224210/milestones/M2-scrutiny.md — drugi prolaz, FU-1)

## Assertion IDs covered
- AS-058

## Follow-up scope (from M2-scrutiny.md, 2. prolaz)
Implementirati preporuke FU-1 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati follow-up sekciju i redove tabele za navedene tvrdnje u cjelosti).

### Dokaz mutacijom (odluka orkestratora)
Živa (produkciona) baza se NIKAD ne mijenja radi testiranja — ni privremeno, ni u transakciji. Mutacijsku provjeru raditi isključivo na privremenom lokalnom Supabase stacku u GitHub Actions (npr. poseban job ili matrica koja primijeni oslabljenu verziju politike preko dodatne SQL skripte samo u tom jobu i očekuje da odgovarajući test padne). Rezultat svake mutacije zapisati u handoff (tabela: politika → test koji pada). Ako to nije izvodljivo, umjesto mutacije dati strukturni test koji čita definicije politika iz `pg_policies` na lokalnom stacku i provjerava da sadrže `venue_is_live` / ispravan WITH CHECK.

## Clarified implementation
Naslijeđeno od F012 (features/F012-*.md, sekcija „Clarified implementation“, i clarifications/F012-clarification.md).

## Definition of done
Naslijeđeno od F012, plus: svaka tvrdnja koja je u M2-scrutiny.md (2. prolaz) bila FAIL sada ima test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e koje dodaš/mijenjaš pokrenuto lokalno. GitHub Actions run na HEAD-u zelen za OBA joba (verify, e2e), provjereno preko API-ja.
