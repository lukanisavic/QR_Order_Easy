# F168: Sitne M6 popravke, 2. prolaz (M6 scr. FU-B..FU-E)

**Milestone:** M9 — Završno
**Estimated worker time:** 45 minutes
**Depends on:** F155

## Assertion IDs covered
- AS-122, AS-127, AS-128, AS-133, AS-165, AS-190

## Scope (iz milestones/M6-scrutiny.md, 2. prolaz)
**FU-B (minor, AS-133): call sound while orders are in error.**
- Play the call sound when calls are loaded, whatever the orders `load.kind`. At least, do not prime the request tracker while orders are in error, so calls that arrived meanwhile still sound once.
- Show the `requestsFailed` state on the orders tab (`OrderBoard`/`ServiceRequestList`).
- Tests: a provider test with `initialOrders=null` where a realtime call INSERT plays its kind. Render the list inside `OrderBoard` and check the table name.

**FU-C (minor, AS-122): realtime state on re-subscribe or sign-out.**
- Reset to "connecting" when the subscribe effect re-runs.
- Handle `SIGNED_OUT` and an expired session in `onAuthStateChange` (set "disconnected").
- Map "connecting" that lasts longer than N seconds to the "connection lost" warning.
- Add unit tests for re-subscribe and sign-out.

**FU-D (minor, AS-165): test infra hygiene.**
- Make `retryNet` refuse to re-run writes, or stop wrapping inserts in it.
- Use `recoveredUsers()` in teardown, or delete it.
- Log or fail on cleanup errors instead of a blanket `catch {}`.
- Make the AS-136 `waitFor` at line 342 use `toHaveBeenCalledTimes`.

**FU-E (minor, AS-127/128/190):**
- Show volume 0 as a distinct status (e.g. `data-sound="silent"`), not "on".
- Report a `false` return from `activate()` to Sentry.
- Extend the AS-190 "no amount" check to whole-number amounts next to a currency word or symbol.

**FU-5 (decision, carried over from pass 1):**

## Clarified implementation (naslijeđeno)
Vidi F058, F097, F163, F164, F167 i clarifications/FUNKCIONALNE-ODLUKE.md. Ne slabiti pouzdanost testova postignutu u F163.

## Definition of done
- Testovi sa ID-jevima tvrdnji; pun npm test (grane ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka.

## Dopuna orkestratora (M6 UX, opciono uglađivanje)
- Natpis „prije N minuta“ osvježava se na 30 s — smanji na 15 s ili poravnaj osvježavanje na granicu minute.
- Aktivne kartice porudžbina u panelu osoblja ne prikazuju ko je prihvatio — dodaj „Prihvatio: ime“ (kao u vlasnikovom prikazu), uz test.
- Na telefonu 390 px veza „Moj nalog“ u navigaciji osoblja je odsječena desno — popravi raspored (prelom ili skraćeni natpis), provjeri na pixel-7 e2e.

## Dopuna orkestratora (pregled F066)
- `tests/unit/AS-155-venue-settings-ui.test.tsx` „server_error_and_network_failure“ pao je jednom u punom puštanju, a prolazi sam — pronađi uzrok (vjerovatno neočekivano čekanje/tajmer ili dijeljeno stanje mocka) i popravi, bez slabljenja testa.
