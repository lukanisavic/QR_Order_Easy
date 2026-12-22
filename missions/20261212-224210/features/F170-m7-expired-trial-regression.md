# F170: Testovi: istekla proba ne gasi lokal (M7 scr. FU-2)

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F169

## Assertion IDs covered
- AS-160

## Izvor
M7 scrutiny (milestones/M7-scrutiny.md), FU-2. Pročitaj i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-2 — Regression tests for AS-160 (expired trial does not disable the venue).** Add a live test (vitest, service-role setup) with a trial venue whose trial_ends_at is 5 days in the past. Assert that get_guest_menu returns the menu, submit_order succeeds for an active table, a service request can be created, and a staff session can read and update orders under RLS. Extend the e2e spec after `setTrial(-5)` to load the guest table URL and open /osoblje as staff. Optionally add a check that no cron.job command references venues or trial_ends_at. Any added date check or auto-disable job must turn these tests red.

## Clarified implementation (naslijeđeno)
Vidi handoffe F063–F104 za ovaj dio, F067-handoff (dnevne tabele, stats_counted_at), clarifications/FUNKCIONALNE-ODLUKE.md. Migracije samo nove, primijeniti uživo kroz MCP i provjeriti.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje popravke mora oboriti test (dokaži privremenim vraćanjem).
- Pun npm test (grane ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.
