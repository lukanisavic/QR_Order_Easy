# F196: AS-167 smoke strog, probe token van URL-a, pravi 404, deploy-smoke workflow (M9 scrutiny FU-3 (dio koda; potvrdu u Sentry UI daje korisnik na kraju — ne tražiti token))

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F195
**Tag:** [CLARIFIED-AUTO] (follow-up M9 scrutiny 1. prolaz; nasljeđuje clarification-e roditeljskih feature-a navedenih u M9-scrutiny.md redovima za ove tvrdnje)

## Assertion IDs covered
- AS-167, AS-168

## Scope
Implementirati **FU-3 (dio koda; potvrdu u Sentry UI daje korisnik na kraju — ne tražiti token)** iz `missions/20261212-224210/milestones/M9-scrutiny.md` (sekcija "Recommended follow-up features") u cjelosti, svaku stavku. Ako je stavka već riješena u trenutnom kodu, zabilježiti to u handoff-u sa dokazom.

## Definition of done
- Testovi sa ID-em asercije u imenu za svaku izmjenu; puni npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA.
- Migracije po supabase/migrations/README.md, primijenjene uživo jednom i vidljive u živoj istoriji.
- Živa baza čista (samo Caffe Bar Demo + 3 naloga), bez stvarne e-pošte, bez slabljenja postojećih testova.
