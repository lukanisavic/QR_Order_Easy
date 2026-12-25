# F200: Gost i osoblje robusnost (M9 scrutiny FU-7)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F199
**Tag:** [CLARIFIED-AUTO] (follow-up M9 scrutiny 1. prolaz; nasljeđuje clarification-e roditeljskih feature-a navedenih u M9-scrutiny.md redovima za ove tvrdnje)

## Assertion IDs covered
- AS-122, AS-111, AS-098, AS-182, AS-156

## Scope
Implementirati **FU-7** iz `missions/20261212-224210/milestones/M9-scrutiny.md` (sekcija "Recommended follow-up features") u cjelosti, svaku stavku. Ako je stavka već riješena u trenutnom kodu, zabilježiti to u handoff-u sa dokazom.

Dodatno (iz F199 handoff-a, samo testovi):
- AS-144: javni signup je isključen uživo (2026-12-25), pa test u `tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts` više ne smije da se preskoči ako se signup ponovo uključi — tada treba da padne sa jasnom porukom.
- Testovi izolacije/RLS koji prave lokale bez statusa (`pending`) mogu prolaziti i kad zaštita ne radi (nađeno u AS-057). Pregledati ostale takve testove i ojačati one koji zato ne mogu pasti (aktivan lokal + pozitivna kontrola).

## Definition of done
- Testovi sa ID-em asercije u imenu za svaku izmjenu; puni npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA.
- Migracije po supabase/migrations/README.md, primijenjene uživo jednom i vidljive u živoj istoriji.
- Živa baza čista (samo Caffe Bar Demo + 3 naloga), bez stvarne e-pošte, bez slabljenja postojećih testova.
