# F225: Zaštita i testovi opasnih putanja baze (M9 scrutiny 3. prolaz, FU-4)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F224
**Tag:** [CLARIFIED-AUTO] (nasljeđuje pojašnjenja dijelova koji pokrivaju iste tvrdnje)

## Assertion IDs covered
- AS-024, AS-057, AS-060, AS-141

## Scope
Prvi dio (3. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: Nalazi 5 i 6 i preporuka FU-4.

## Definition of done
- Testovi na lokalnom steku za `orphan_owner_auth_user_id`: stari nalog sa profilom, stari nalog bez profila, anon odbijen. Test pada ako se izgubi uslov „nema profil“.
- Živi AS-141 test čišćenja odbija udaljenu bazu osim uz izričitu dozvolu; u CI-ju i dalje radi na lokalnom steku i obavezan je.
- Katalog test sa spiskom dozvoljenih funkcija i pogleda koje mogu da pozovu anon i prijavljeni korisnici.
- Test lokali `F136`/`F143` dobijaju naziv koji alati za čišćenje prepoznaju.
- Migracija na živoj bazi nije u obimu. Ako katalog test otkrije stvarnu rupu: PARTIAL sa SUGGESTED FOLLOWUP.
- Postojeće tvrdnje se ne slabe. Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.
