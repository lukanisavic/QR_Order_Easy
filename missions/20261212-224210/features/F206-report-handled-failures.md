# F206: Prijava obrađenih infrastrukturnih grešaka u Sentry (M9 scrutiny 2. prolaz, FU-E)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F205
**Tag:** [CLARIFIED-AUTO] (follow-up M9 scrutiny 2. prolaz; nasljeđuje clarification-e roditeljskih feature-a za ove tvrdnje)

## Assertion IDs covered
- AS-167

## Scope
Implementirati **FU-E** iz `missions/20261212-224210/milestones/M9-scrutiny.md` (sekcija "Recommended follow-up features", uz pripadajuće redove u "Validator experiments", "Assertions" i "Findings that need action") u cjelosti. Ako je stavka već riješena u trenutnom kodu, zabilježiti to u handoff-u sa dokazom.

Tajne za `sentry-delivery` posao postavlja korisnik (opciono); nije uslov za COMPLETE.

## Definition of done
- Test koji na starom kodu pada, a na novom prolazi, sa ID-em asercije u imenu, za svaku izmjenu ponašanja; pun npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA; izmjena objavljena na produkciji.
- Migracije (ako ih ima) po supabase/migrations/README.md, primijenjene uživo jednom.
- Živa baza i Storage čisti (samo Caffe Bar Demo + 3 naloga), bez stvarne e-pošte, bez slabljenja postojećih testova.
