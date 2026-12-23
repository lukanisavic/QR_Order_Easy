# F180: contact_messages — brisanje test poruka (follow-up F081 PARTIAL)

**Milestone:** M8
**Estimated worker time:** 15 minutes
**Depends on:** F081
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F081 clarification)

## Assertion IDs covered
- AS-016 (poruke se čuvaju; testovi ne smiju ostavljati podatke)

## Problem (iz F081 handoff-a)
Migracija `20261231180000_contact_messages.sql` daje service_role samo `select, insert`. Čišćenje live testova (afterAll i globalni teardown) zato tiho ne briše redove: u live bazi je ostalo 36 test redova (`test-f081-*@example.invalid` / ime `test-f081 ...`) i 4 throttle reda (scope `contact`), a svaki live run dodaje ~9.

## Scope
- NOVA migracija (poseban repo fajl, primijenjena kroz Supabase MCP `apply_migration`, tačno jedan unos u istoriji): `grant delete on public.contact_messages to service_role;`. Ne dirati F081 fajl. anon/authenticated i dalje bez delete/update. Superadmin brisanje iz panela NIJE dio ovog zadatka (F084 odlučuje).
- Provjeriti u rolled-back transakciji da anon/authenticated i dalje ne mogu brisati.
- Test cleanup u live testovima mora prijaviti grešku brisanja (ne tiho ignorisati) — test pada ako cleanup ne uspije.
- Nakon migracije: popisati tačne test redove (samo oni koji odgovaraju scripts/test-data-rules.mjs), obrisati ih kroz postojeći teardown/report skriptu ili service-role, ponovo pokrenuti `tests/unit/AS-016-contact-live.test.ts` i potvrditi 0 ostataka (contact_messages i throttle scope `contact` test ključevi).
- Ako MCP/klasifikator odbije primjenu migracije: Status BLOCKED, bez zaobilaženja drugim putem.

## Definition of done
- Migracija live + repo, cleanup radi i glasno pada na grešku, 0 test ostataka, puni suite + CI zeleni.
