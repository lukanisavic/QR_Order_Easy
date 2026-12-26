# F226: Prijava svih obrađenih kvarova u Sentry (M9 scrutiny 3. prolaz, FU-1)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F225
**Tag:** [CLARIFIED-AUTO] (nasljeđuje pojašnjenja dijelova koji pokrivaju iste tvrdnje)

## Assertion IDs covered
- AS-167

## Scope
Prvi dio (3. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: Nalaz 1 i preporuka FU-1.

## Definition of done
- Svako mjesto iz nalaza 1 koristi `reportFailure`, uključujući kvarove u pregledniku (otpremanje u Storage, QR PDF/PNG, realtime kanal koji ostaje prekinut).
- Kvar baze daje opštu grešku, ne „nije pronađeno“ ili „zauzeto“.
- Nikad se ne šalje korisnički unos.
- Test po putanji, test da `reportFailure` radi flush, i test koji skenira serverske sekcije za `.error` bez prijave.
- Postojeće tvrdnje se ne slabe. Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.
