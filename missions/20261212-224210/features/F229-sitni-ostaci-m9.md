# F229: Sitni ostaci M9 (M9 scrutiny 3. prolaz, FU-6)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F228
**Tag:** [CLARIFIED-AUTO] (nasljeđuje pojašnjenja dijelova koji pokrivaju iste tvrdnje)

## Assertion IDs covered
- AS-013, AS-035, AS-115, AS-122, AS-165

## Scope
Prvi dio (3. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: Nalazi 8 i 9, minor napomene u tabeli i preporuka FU-6.

## Definition of done
- Popravljena trka u AS-115 testu bez slabljenja tvrdnje; provjera „bez osvježavanja“ preko oznake na `window`; provjera `--coverage` u `test` skripti; ponovno otvaranje `/panel` i `/osoblje` poslije odjave u e2e; porudžbina koja stigne tokom ponovnog učitavanja spiska ostaje vidljiva; dužina emoji poruke u kontakt formi.
- ESLint preskače generisane `.vitest` izvještaje.
- Postojeće tvrdnje se ne slabe. Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.

## Dodatak (F225)
Živi testovi povremeno padaju na mrežnom isteku od 10 s pri pripremi ili čišćenju (`tests/helpers/live-fixtures.ts`; u F225 to su bili AS-131 i AS-052). Učiniti pripremu i čišćenje otpornijim (duži rok, a ponavljanje samo tamo gdje upis ne može nastati dvaput). Provjere ponašanja se ne ponavljaju i ne slabe.

## Dodatak (F226)
Ekrani osoblja šalju prijavu pri svakom neuspjelom osvježavanju (na 30 s). Svesti na jednu prijavu po prekidu, po uzoru na `use-active-order-count.ts` iz F226, sa testom (AS-167).
