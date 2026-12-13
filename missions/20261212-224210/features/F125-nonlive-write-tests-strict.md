# F125: Strogi testovi upisa za neaktivan lokal (M2 scrutiny 3. prolaz, FU-1)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F123
**Follow-up of:** F122 (missions/20261212-224210/milestones/M2-scrutiny.md — treći prolaz, FU-1)

## Assertion IDs covered
- AS-029
- AS-039
- AS-045

## Follow-up scope (from M2-scrutiny.md, 3. prolaz)
Implementirati FU-1 iz `missions/20261212-224210/milestones/M2-scrutiny.md` u cjelosti (pročitati i redove tabele za AS-029/039/045):
- owner `orders.insert` provjera mora moći pasti SAMO zbog RLS (npr. postojeća porudžbina seed-ovana drugog dana, ili zahtijevati grešku 42501);
- helperi prihvataju samo 42501, ili bez greške sa 0 pogođenih redova — nikakva druga greška ne prolazi;
- provjere koje triggeri uvijek blokiraju zamijeniti dozvoljenim kolonama (npr. `status`, `is_unavailable`);
- pozitivna kontrola na aktivnom lokalu za SVAKU provjeru upisa;
- proširiti `scripts/ci-rls-mutation.sh`: mutacija za svako insert pravilo i `venues_update`, preko pending/rejected/disabled testova; mutacija se računa kao uhvaćena samo kad padne baš taj test.

### Odluka orkestratora
Mutacije isključivo na privremenom lokalnom Supabase stacku u CI-ju; živa baza se nikad ne mijenja radi testova; skripta mora i dalje odbijati ne-lokalni DB_URL i vraćati politike tačno na definicije iz migracija. Rezultat svake mutacije (pravilo → test koji pada) zapisati u handoff.

## Clarified implementation
Naslijeđeno od F011/F012 (features/F011-*.md, F012-*.md, sekcija „Clarified implementation“).

## Definition of done
Naslijeđeno od F011, plus: AS-029/039/045 imaju test koji bi pao kada bi se `venue_is_live` uklonio iz bilo kog pojedinačnog insert pravila ili `venues_update` (dokazano mutacijom u CI-ju). lint, typecheck, test (≥90%), build prolaze. GitHub Actions run na HEAD-u zelen za OBA joba, provjereno preko API-ja.
