# F165: Starost porudžbine i zvuk zahtjeva — testovi na pravom putu (M6 scr. FU-1, FU-3)

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 45 minutes
**Depends on:** F164

## Assertion IDs covered
- AS-124
- AS-179

## Izvor
M6 scrutiny (milestones/M6-scrutiny.md), FU-1 i FU-3. Pročitaj odgovarajući dio izvještaja i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-1 (AS-124, major): test that the real order board shows the age.** Add a unit test that renders the real `OrderBoard` (and `ServiceRequestCard`) with a mocked `useStaffOrders` and fake timers. It must check that each card's `order-time-ago` shows the right text (e.g. "prije 3 minuta") and that it moves to "prije 4 minuta" when the clock advances, without remounting. Optionally fix the device-clock problem: on load, measure the gap between server time (a response `Date` header or `now()` from the RPC) and `Date.now()`, and subtract it. Also show finer age above 60 min (e.g. "1 h 45 min"). Done when removing `<TimeAgo>` from `order-board.tsx` makes the test fail.
**FU-3 (AS-179, major): test the request sound from the realtime path.** Add a provider-level test. Mock `createBrowserSoundEngine`, push a realtime `service_requests` INSERT for each kind (`waiter`, `pay_card`, `pay_cash`), and assert `play` was called with that kind, never `"order"`. Also assert a new order calls `play("order")`. If `poziv-konobara.wav` fails to load, the engine should make a different built-in tone (e.g. a two-tone oscillator), not reuse the order sound. Add a unit test that the fallback buffer differs from the order buffer. Report the failed load to Sentry.

## Clarified implementation (naslijeđeno)
Vidi features/F058-staff-service-requests.md, F059, F097 "Clarified implementation" i clarifications/FUNKCIONALNE-ODLUKE.md.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje ispravljenog ponašanja mora oboriti test.
- Pun npm test (pokrivenost grana ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.
