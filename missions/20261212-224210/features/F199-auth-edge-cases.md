# F199: Auth i sesija rubni slučajevi (M9 scrutiny FU-6)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F198
**Tag:** [CLARIFIED-AUTO] (follow-up M9 scrutiny 1. prolaz; nasljeđuje clarification-e roditeljskih feature-a navedenih u M9-scrutiny.md redovima za ove tvrdnje)

## Assertion IDs covered
- AS-030, AS-032, AS-036, AS-057, AS-060

## Scope
Implementirati **FU-6** iz `missions/20261212-224210/milestones/M9-scrutiny.md` (sekcija "Recommended follow-up features") u cjelosti, svaku stavku. Ako je stavka već riješena u trenutnom kodu, zabilježiti to u handoff-u sa dokazom.

Dodatno (iz F196 handoff-a): `/dev/sentry-test` i `/dev/tema` u produkciji vraćaju HTTP 200 umjesto 404; riješiti istim pravilom u `src/proxy.ts` kao probnu stranicu.

## Definition of done
- Testovi sa ID-em asercije u imenu za svaku izmjenu; puni npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA.
- Migracije po supabase/migrations/README.md, primijenjene uživo jednom i vidljive u živoj istoriji.
- Živa baza čista (samo Caffe Bar Demo + 3 naloga), bez stvarne e-pošte, bez slabljenja postojećih testova.
