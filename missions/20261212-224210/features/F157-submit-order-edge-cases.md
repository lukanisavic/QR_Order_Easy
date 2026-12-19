# F157: Rubni slučajevi slanja porudžbine (dopuna F151)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F153
**Follow-up of:** F151 (pregled orkestratora, 2026-12-19)

## Assertion IDs covered
- AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.
- AS-108: Gost ne može poslati praznu korpu.
- AS-176: Gost ne može postaviti količinu jedne stavke veću od 20.

## Problem (iz čitanja koda; prvo potvrditi testom koji pada)
1. 20261220100000_submit_order_robustness.sql sabira količine sa `group by i.value ->> 'product_id'` (tekst). Isti UUID velikim i malim slovima su dvije grupe, pa ručno sastavljen zahtjev prelazi 20 komada. Isto važi za Map u submitOrderSchema (src/lib/guest/order.ts).
2. Ključ idempotencije živi samo u useRef (guest-menu-cart.tsx). Ako se odgovor izgubi, gost osvježi stranicu i pošalje istu korpu (čuva se u localStorage), nastaje dupla porudžbina.
3. `crypto.randomUUID()` postoji samo na https/localhost; bez njega slanje puca prije poziva servera.

## Rješenje (odluka orkestratora)
- Nova migracija (poslije 20261220100000): grupisati po `::uuid`; ostalo u submit_order neizmijenjeno. Isto normalizovati u zod šemi.
- Ključ i otisak sadržaja čuvati po stolu u localStorage dok ne stigne konačan odgovor; poslije reload-a ista korpa koristi isti ključ. Poslije potvrđenog uspjeha obrisati, da namjerna ista porudžbina dobije novi ključ. Ključ ističe poslije 10 minuta. Blokiran storage ne smije da sruši slanje.
- Ako randomUUID ne postoji, koristiti crypto.getRandomValues; isti obrazac provjeriti u getDeviceToken.

## Clarified implementation
Naslijeđeno od F046 i F151; gdje se razlikuju, važi ovaj fajl.

## Definition of done
- Živi test: isti UUID velikim/malim slovima, zbir 21 → invalid_quantity, ništa upisano.
- UI testovi: izgubljen odgovor + reload → isti ključ; uspjeh pa ista korpa → novi ključ; istekao ključ → novi; bez randomUUID slanje radi; blokiran storage.
- lint, typecheck, `npm test` (pokrivenost ≥90%) zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
