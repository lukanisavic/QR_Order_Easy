# F178: M7 scrutiny 3. prolaz — opcione popravke (FU-10..FU-12)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F168
**Tag:** [CLARIFIED-AUTO] (nasljeđuje clarification F063/F065/F069/F174–F177)

## Assertion IDs covered
- AS-144, AS-156, AS-150, AS-153, AS-068

## Scope
Vidi `milestones/M7-scrutiny.md` (3. prolaz), FU-10, FU-11, FU-12 — prenijeti tačno.

## Odluka orkestratora (AUTONOMNA)
- FU-10: worker postavlja `[auth] enable_signup = false` u `supabase/config.toml` (lokalno/CI) i provjerava da registracija vlasnika, zaposlenih i superadmin kreiranje lokala rade (svi idu preko admin API-ja). Isključivanje javnog sign-up-a na hostovanom projektu nije dostupno kroz Supabase MCP; orkestrator to rješava na kraju misije (Dashboard → Authentication → "Allow new users to sign up" off — jedina radnja korisnika, ili Management API ako postane dostupan). Ako je izvodljivo bez podešavanja Dashboard-a, worker dodaje i zaštitu u bazi (npr. trigger/hook koji odbija `@staff.qr-order-easy.invalid` osim za service_role) uz dokaz u rolled-back transakciji; inače BLOCKED dio samo za hostovani prekidač.
- Live test `anon.auth.signUp` sa staff domenom mora pasti tek nakon što je hostovani prekidač isključen; do tada test označiti kao uslovni (skip sa jasnim razlogom samo ako je signup uključen) i zapisati u handoff.

## Definition of done
- FU-11 i FU-12 urađeni sa testovima; FU-10 repo dio urađen, hostovani dio zapisan; puni suite + CI zeleni; bez zaostalih test podataka.

## Dopuna (M7 UX zapažanja, ne krše tvrdnje)
- Prosječno vrijeme posluživanja prikazuje se sa tačkom ("3.4 min"); za sr koristiti zarez ("3,4 min") preko Intl formatiranja po jeziku.
- Stubići grafikona statistike nemaju vidljive vrijednosti ni datume (samo aria-label); dodati vidljivu oznaku vrijednosti i ose/datume.
