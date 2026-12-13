# F122: venue_is_live u profiles_select i potpuni testovi neaktivnog lokala (M2 scrutiny 2. prolaz, FU-2)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F121
**Follow-up of:** F011 (missions/20261212-224210/milestones/M2-scrutiny.md — drugi prolaz, FU-2)

## Assertion IDs covered
- AS-039
- AS-029
- AS-045

## Follow-up scope (from M2-scrutiny.md, 2. prolaz)
Implementirati preporuke FU-2 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati follow-up sekciju i redove tabele za navedene tvrdnje u cjelosti).

### Dokaz mutacijom (odluka orkestratora)
Živa (produkciona) baza se NIKAD ne mijenja radi testiranja — ni privremeno, ni u transakciji. Mutacijsku provjeru raditi isključivo na privremenom lokalnom Supabase stacku u GitHub Actions (npr. poseban job ili matrica koja primijeni oslabljenu verziju politike preko dodatne SQL skripte samo u tom jobu i očekuje da odgovarajući test padne). Rezultat svake mutacije zapisati u handoff (tabela: politika → test koji pada). Ako to nije izvodljivo, umjesto mutacije dati strukturni test koji čita definicije politika iz `pg_policies` na lokalnom stacku i provjerava da sadrže `venue_is_live` / ispravan WITH CHECK.

## Clarified implementation
Naslijeđeno od F011 (features/F011-*.md, sekcija „Clarified implementation“, i clarifications/F011-clarification.md).

## Definition of done
Naslijeđeno od F011, plus: svaka tvrdnja koja je u M2-scrutiny.md (2. prolaz) bila FAIL sada ima test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e koje dodaš/mijenjaš pokrenuto lokalno. GitHub Actions run na HEAD-u zelen za OBA joba (verify, e2e), provjereno preko API-ja.

## Napomena orkestratora (nakon F121)
- `scripts/ci-rls-mutation.sh` (F121) vraća SELECT/UPDATE politike na tačne definicije. Ako ovaj feature mijenja bilo koju politiku (npr. profiles_select), ažurirati restore blok u toj skripti da odgovara novim migracijama, i proširiti skriptu mutacijama za politike koje ovdje dodaješ. Skripta mora i dalje odbijati ne-lokalni DB_URL.
