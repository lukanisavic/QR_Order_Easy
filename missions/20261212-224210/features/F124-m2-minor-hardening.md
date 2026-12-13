# F124: Sitna ojačanja M2 (FU-4) (M2 scrutiny 2. prolaz, FU-4)

**Milestone:** M9 — Završna provjera i objava
**Estimated worker time:** 30 minutes
**Depends on:** F112
**Follow-up of:** F016 (missions/20261212-224210/milestones/M2-scrutiny.md — drugi prolaz, FU-4)

## Assertion IDs covered
- AS-035
- AS-161
- AS-057

## Follow-up scope (from M2-scrutiny.md, 2. prolaz)
Implementirati preporuke FU-4 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati follow-up sekciju i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F016 (features/F016-*.md, sekcija „Clarified implementation“, i clarifications/F016-clarification.md).

## Definition of done
Naslijeđeno od F016, plus: svaka tvrdnja koja je u M2-scrutiny.md (2. prolaz) bila FAIL sada ima test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e koje dodaš/mijenjaš pokrenuto lokalno. GitHub Actions run na HEAD-u zelen za OBA joba (verify, e2e), provjereno preko API-ja.

## Dodatno — M2 scrutiny 4. prolaz (minor FU, orkestrator)
Preuzeti „Recommended follow-up“ iz `milestones/M2-scrutiny.md` (4. prolaz) u cjelosti: zaštita u `scripts/ci-rls-mutation.sh` prihvata SAMO host tačno `127.0.0.1` ili `localhost` (parsirati URL, ne tražiti tekst); jedinstvena oznaka za profiles provjeru; politike prije mutacija resetovati iz migracija; kreiranje test korisnika sigurno za ponavljanje; greške čišćenja glasno padaju; trial-lokal test proširiti na čitanje osoblja i sve probe upisa.

- (M2 UX / F022) Odbijeni vlasnik se vodi na `/na-cekanju` (URL kaže „pending“). Uvesti neutralnu rutu (npr. `/status-lokala`) ili posebnu `/odbijen`, ažurirati route-guard i AS-029/AS-045 testove; tekst ostaje „Zahtjev nije odobren“.

- (F025) Kad superadmin postavi novu lozinku vlasniku, postojeće sesije vlasnika ostaju aktivne. Opozvati ih (web-pretragom provjeriti aktuelni Supabase način; npr. security definer funkcija koja briše redove iz `auth.sessions`/`auth.refresh_tokens` za tog korisnika, pozivana samo service ključem). Test: stara sesija ne dolazi do /panel poslije resetovanja.
