# F198: Strožija i ponovljiva LCP provjera (M9 scrutiny FU-5 (bez novog CI posla koji zahtijeva tajne; jednokratno lighthouse mjerenje protiv produkcije u evidenciji je prihvatljivo))

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F197
**Tag:** [CLARIFIED-AUTO] (follow-up M9 scrutiny 1. prolaz; nasljeđuje clarification-e roditeljskih feature-a navedenih u M9-scrutiny.md redovima za ove tvrdnje)

## Assertion IDs covered
- AS-119

## Scope
Implementirati **FU-5 (bez novog CI posla koji zahtijeva tajne; jednokratno lighthouse mjerenje protiv produkcije u evidenciji je prihvatljivo)** iz `missions/20261212-224210/milestones/M9-scrutiny.md` (sekcija "Recommended follow-up features") u cjelosti, svaku stavku. Ako je stavka već riješena u trenutnom kodu, zabilježiti to u handoff-u sa dokazom.

## Definition of done
- Testovi sa ID-em asercije u imenu za svaku izmjenu; puni npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA.
- Migracije po supabase/migrations/README.md, primijenjene uživo jednom i vidljive u živoj istoriji.
- Živa baza čista (samo Caffe Bar Demo + 3 naloga), bez stvarne e-pošte, bez slabljenja postojećih testova.
