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

## Commands run
`npx vitest run tests/unit/AS-10` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (see Notes)

## Decisions made
- Napomena je opcionalno polje `note` na CartItem u localStorage korpi (F044 model); nema promjena baze, nema MCP poziva.
- Limit 200 znakova: maxLength na polju + normalizeNote u logici i parseCart.
- Prazna napomena se uklanja iz stavke.

## Out-of-scope work needed
Slanje napomena uz porudžbinu (kasniji feature slanja).

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Zbog localStorage korpe (F044) nema zod/RPC sloja; validacija je čista funkcija.

## Notes for the next worker
Manual: 1) otvori /m/<token>, Dodaj; 2) Korpa, upiši napomenu; 3) osvježi, napomena i ukupno ostaju.
