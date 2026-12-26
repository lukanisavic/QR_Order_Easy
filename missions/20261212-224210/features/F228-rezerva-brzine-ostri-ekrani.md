# F228: Rezerva brzine za oštre ekrane i detaljne slike (M9 scrutiny 3. prolaz, FU-5)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F227
**Tag:** [CLARIFIED-AUTO] (nasljeđuje pojašnjenja dijelova koji pokrivaju iste tvrdnje)

## Assertion IDs covered
- AS-119

## Scope
Prvi dio (3. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: Nalazi 7 i 10, eksperiment 1 i preporuka FU-5.

## Definition of done
- Meni ispod 3000 ms i na DPR 3 i sa devet detaljnih otpremljenih slika; budžet i usporenje se ne mijenjaju; svi uzorci zapisani.
- Perf slučajevi: DPR 3, devet detaljnih slika, meni koji se otvara na Hrani, različiti tekstovi proizvoda, jedan nezagrijan uzorak.
- Provjera prve slike koristi grupu na kojoj se meni otvara.
- `perf.yml` putanje dopunjene po FU-5.
- Zagrijavanje (F209) i meni i dalje koriste isti izvor varijanti. Snimci menija prije i poslije na DPR 2 i 3, da slike ostanu dovoljno oštre.
- Postojeće tvrdnje se ne slabe. Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.
