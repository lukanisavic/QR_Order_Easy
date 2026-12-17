# Handoff: F045 — Napomene na stavkama i pregled korpe

## Status
COMPLETE

## Assertions covered
AS-105: PASS — unit test_AS_105_* (napomena, limit 200, prazna napomena, izolacija stavki)
AS-106: PASS — unit test_AS_106_* (stavke, količine, napomene, ukupno, prazno stanje)

## Files changed
src/lib/guest/cart.ts
src/components/guest/cart/guest-menu-cart.tsx
messages/sr.json
messages/en.json
tests/unit/AS-105-AS-106-cart-notes.test.tsx
tests/e2e/AS-105-AS-106-guest-cart-notes.spec.ts
missions/20261212-224210/handoffs/evidence/F045-cart-notes-pixel-7.png

## Commands run
`npx vitest run tests/unit/AS-10` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test AS-105 --project=pixel-7` (0, mobile profile, 1 passed)
`npm test` (1 locally: flaky AS-092 + live-DB AS-024/AS-058; CI verify and e2e green)

## Decisions made
- Napomena je opcionalno polje `note` na CartItem u localStorage korpi (F044 model); nema promjena baze, nema MCP poziva.
- Limit 200 znakova: maxLength na polju + normalizeNote u logici i parseCart.
- Prazna napomena se uklanja iz stavke.

## Out-of-scope work needed
Slanje napomena uz porudžbinu (kasniji feature slanja).

## Blockers
Nema. (Zod ostaje za F046 gdje napomena stiže na server.)

## Autonomous decisions
AUTONOMOUS_DECISION: Zbog localStorage korpe (F044) nema zod/RPC sloja; validacija je čista funkcija.

## Notes for the next worker
Manual: 1) otvori /m/<token>, Dodaj; 2) Korpa, upiši napomenu; 3) osvježi, napomena i ukupno ostaju.

Evidence: Playwright flow (mobile Pixel 7) dodaj stavku, napomena, pregled sa količinama i ukupno 6,50 €, 201. znak odbijen, reload čuva napomenu. Screenshot: missions/20261212-224210/handoffs/evidence/F045-cart-notes-pixel-7.png
