# F167: Sitne M6 popravke (M6 scr. FU-4)

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 45 minutes
**Depends on:** F165, F166

## Assertion IDs covered
- AS-128
- AS-129
- AS-138
- AS-139
- AS-165
- AS-174
- AS-190

## Izvor
M6 scrutiny (milestones/M6-scrutiny.md), FU-4. Pročitaj odgovarajući dio izvještaja i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-4 (minor, hardening):** a combined small-fixes feature:
- (a) Start `conn` as "disconnected" until the first SUBSCRIBED. Show the warning if there is no session. Add a `data-realtime` attribute and use it in the e2e instead of the 3 s sleep.
- (b) Treat volume 0 as muted, or show a warning. Play the preview only on arrow, Page and Home/End keys.
- (c) Send `activate()` failures to Sentry.
- (d) In `live-fixtures.ts`, retry only GET/HEAD and remove the fake-200 for create-user. Narrow the network regex. Fit attempts × timeout inside the test timeout. In CI, fail when live env vars are missing (`REQUIRE_LIVE=1`).
- (e) Add the `\d+[.,]\d{2}` check to the AS-190 cash, waiter and no-table unit cases, plus a cash e2e variant.
- (f) A truly parallel live test with two different staff sessions advancing the same order: exactly one `ok`.
- (g) Live tests of the owner calling `setProductUnavailableAction` and `resolveRequestAction`, including against another venue.
- (h) Make `products_guard` an allow-list (only `is_unavailable` may change for non-owners).
- (i) Move the note length check in `submit_order` after `btrim`, and strip NUL and lone surrogates in `noteSchema`.

## Clarified implementation (naslijeđeno)
Vidi features/F058-staff-service-requests.md, F059, F097 "Clarified implementation" i clarifications/FUNKCIONALNE-ODLUKE.md.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje ispravljenog ponašanja mora oboriti test.
- Pun npm test (pokrivenost grana ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.

## Napomene orkestratora
- (d) „fake-200 za create-user“: ne vraćati lažni uspjeh — ako ponovljeni createUser dobije 422 nakon mrežne greške, pronaći postojećeg korisnika i registrovati ga za čišćenje, ali to mora biti jasno u kodu (ne maskirati kao 201 odgovor servera). Ne slabiti pouzdanost postignutu u F163 (3 uzastopne pune zelene runde ostaje cilj).
- (h) promjena products_guard ide novom migracijom, primijeniti i na živu bazu kroz MCP i provjeriti.
- (i) promjena submit_order ide novom migracijom; ne mijenjati stare.

## Dopuna orkestratora (pregled F166)
- U `tables-grid.tsx` stanje „pozivi nisu učitani“ (`load.kind==="ready" && !requestsReady`) dijeli isti blok kao `tables===null`/greška porudžbina. Provjeri da tekst i dugme za ponovni pokušaj imaju smisla u tom slučaju (i da se ne prikazuje kao trajna greška dok traje prvo učitavanje), uz test.
