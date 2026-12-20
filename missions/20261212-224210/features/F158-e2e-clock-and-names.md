# F158: E2E testovi — sat računara i nazivi (dopuna F154)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 20 minutes
**Depends on:** F154
**Follow-up of:** F147, F154

## Assertion IDs covered
- AS-114: Gost ima dugme „Pozovi konobara“ koje šalje zahtjev osoblju.
- AS-115: Gost ima opciju „Želim da platim“ sa izborom kartica ili keš, koja šalje zahtjev osoblju.
- AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
- AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.

## Problem
1. `tests/e2e/AS-114-AS-115-guest-service-requests.spec.ts` i `tests/e2e/AS-172-AS-173-service-request-cooldown.spec.ts` stare redove pomoću `Date.now() - 61_000`. Kad sat računara žuri u odnosu na bazu, red nije dovoljno star i test pada (lokalno 4 pada, oba projekta).
2. `tests/e2e/AS-154-guest-route-reopen.spec.ts` nosi ID tvrdnje AS-154, koja je nešto sasvim drugo (početna vlasnika).

## Clarified implementation (odluka orkestratora)
- Redove stariti u odnosu na njihov sopstveni `created_at` pročitan iz baze, kao u F147 (`tests/**/AS-172-AS-173-service-cooldown-live.test.ts`). Provjeriti i grešku upisa. Ne povećavati samo marginu i ne slabiti provjere.
- Fajl preimenovati (`git mv`) u `tests/e2e/AS-048-AS-066-AS-075-AS-093-guest-route-reopen.spec.ts`; „guest“ mora ostati u nazivu zbog pixel-7 testMatch. Ažurirati sve reference u kodu ako postoje.
- Mijenjaju se samo testovi; bez izmjena aplikacije i baze.

## Definition of done
- Dva popravljena speca prolaze lokalno na desktop-chromium i pixel-7.
- lint, typecheck, `npm test` zeleni; CI oba joba zelena na push-ovanom commitu, i korak dokaza za pixel-7.
- Nema zaostalih test lokala/korisnika u live bazi.
