# F166: Sto nije „slobodan“ kad pozivi nisu učitani (M6 scr. FU-2)

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F165

## Assertion IDs covered
- AS-136
- AS-133

## Izvor
M6 scrutiny (milestones/M6-scrutiny.md), FU-2. Pročitaj odgovarajući dio izvještaja i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-2 (AS-136, major): no false "free" table when calls failed to load.** Expose the calls loading state from `StaffOrdersProvider` (`requestsReady`, or a requests `load.kind`). `TablesGrid` must show loading/error with a retry instead of tiles while calls are not loaded, the same way it already treats orders. Add unit tests:
- `initialRequests=null` plus an open call on a table: that table is never shown as "free".
- After a successful reload, the table shows as busy.
- A parameterised test over all six statuses (pending, accepted, preparing, ready busy; served, rejected free).

Related to AS-133: `ServiceRequestList` should show requests that loaded even if the orders load failed.

## Clarified implementation (naslijeđeno)
Vidi features/F058-staff-service-requests.md, F059, F097 "Clarified implementation" i clarifications/FUNKCIONALNE-ODLUKE.md.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje ispravljenog ponašanja mora oboriti test.
- Pun npm test (pokrivenost grana ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.
