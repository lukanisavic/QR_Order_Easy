# F227: Testovi koji primijete gubitak ponašanja (M9 scrutiny 3. prolaz, FU-2)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F226
**Tag:** [CLARIFIED-AUTO] (nasljeđuje pojašnjenja dijelova koji pokrivaju iste tvrdnje)

## Assertion IDs covered
- AS-067, AS-150, AS-153, AS-182, AS-185

## Scope
Prvi dio (3. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: Nalaz 2, eksperiment 2 i preporuka FU-2.

## Definition of done
- Pravi JPG kroz formu kategorije u e2e.
- E2E statistike: starija prodaja, drugi period i mjesečni prikaz mijenjaju sadržaj na stranici.
- WebP logo i preuzet PDF u pravom pregledniku: kartica sadrži logo.
- Doslovno `QR182` kroz `deleteTable`.
- Za svaki test zapisati u handoff da pada kad se ponašanje namjerno pokvari.
- Postojeće tvrdnje se ne slabe. Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.
