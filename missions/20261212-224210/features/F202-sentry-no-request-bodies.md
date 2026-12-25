# F202: Sentry bez lozinki i ličnih podataka (M9 scrutiny 2. prolaz, FU-A)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F200
**Tag:** [CLARIFIED-AUTO] (follow-up M9 scrutiny 2. prolaz; nasljeđuje clarification-e roditeljskih feature-a za ove tvrdnje)

## Assertion IDs covered
- AS-167

## Scope
Implementirati **FU-A** iz `missions/20261212-224210/milestones/M9-scrutiny.md` (sekcija "Recommended follow-up features", uz pripadajuće redove u "Validator experiments", "Assertions" i "Findings that need action") u cjelosti. Ako je stavka već riješena u trenutnom kodu, zabilježiti to u handoff-u sa dokazom.

Hitno (sigurnost): ne slati tijelo zahtjeva, kolačiće ni IP ni iz jednog runtime-a. Provjeriti i breadcrumbs, extra/contexts, naslove grešaka i transakcije. Zamijeniti test koji provjerava mrtvu opciju `sendDefaultPii`. Pregled starih događaja u Sentry-ju radi korisnik; ne tražiti nove tokene.

## Definition of done
- Test koji na starom kodu pada, a na novom prolazi, sa ID-em asercije u imenu, za svaku izmjenu ponašanja; pun npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA; izmjena objavljena na produkciji.
- Migracije (ako ih ima) po supabase/migrations/README.md, primijenjene uživo jednom.
- Živa baza i Storage čisti (samo Caffe Bar Demo + 3 naloga), bez stvarne e-pošte, bez slabljenja postojećih testova.
