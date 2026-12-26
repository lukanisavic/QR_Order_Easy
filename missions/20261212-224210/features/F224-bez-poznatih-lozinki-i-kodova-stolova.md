# F224: Bez poznatih lozinki u skriptama i kodova stolova u Sentry-ju (M9 scrutiny 3. prolaz, FU-3)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F209
**Tag:** [CLARIFIED-AUTO] (nasljeđuje pojašnjenja dijelova koji pokrivaju iste tvrdnje)

## Assertion IDs covered
- AS-062, AS-161, AS-167

## Scope
Prvi dio (3. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: Nalazi 3 i 4 i preporuka FU-3.

## Definition of done
- `scripts/check-prerender-warnings.mjs`: nasumične lozinke; odbija bazu koja nije lokalna osim uz izričitu dozvolu; čisti i na Ctrl+C; neuspjelo brisanje je glasna greška (izlaz različit od 0).
- Skeniranje fiksnih lozinki obuhvata `scripts/`, `tests/perf`, `tests/smoke`, `tests/helpers`.
- `scrubEvent` čisti kod stola iz `filename` i `abs_path` u stack okvirima; putanje pravih skripti ostaju upotrebljive za source mape. Test pada na starom kodu.
- Postojeće tvrdnje se ne slabe. Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.
