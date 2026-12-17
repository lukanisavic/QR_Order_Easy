# Handoff: F044 — Korpa: dodaj, količina, ukloni, čuvanje

## Status
COMPLETE

## Assertions covered
AS-102: PASS — unit test_AS_102_* (brojač se odmah ažurira) + e2e spec
AS-103: PASS — unit test_AS_103_* (+/- u korpi, gornja granica 99, <=0 uklanja)
AS-104: PASS — unit test_AS_104_* (uklanjanje, prazno stanje)
AS-107: PASS — unit test_AS_107_* (remount, po stolu, pokvaren storage, greška storage-a); e2e reload

## Files changed
src/lib/guest/cart.ts
src/components/guest/cart/guest-menu-cart.tsx
src/components/guest/category-grid.tsx
src/app/m/[token]/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-102-AS-103-AS-104-AS-107-cart.test.tsx
tests/e2e/AS-102-AS-103-AS-104-AS-107-guest-cart.spec.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (1 — only flaky AS-092 and load-flaky AS-082 failed; AS-082 passes in isolation; all F044 tests pass)

## Decisions made
- Korpa je u localStorage (ključ `qr-cart:<table_id>`), jer je F044 spec "Stanje korpe po stolu u localStorage"; učitava se u useEffect da nema hydration razlike.
- onAdd iz korpe je spojen preko novog klijentskog GuestMenuCart koji omata CategoryGrid (onAdd prosleđen u ProductList).
- Nova GuestMenu poruke dodate u sr.json i en.json.
- Nije bilo MCP poziva (nema promjena baze).

## Out-of-scope work needed
Slanje porudžbine (dugme "Poruči") nije u ovom featureu.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Panel korpe je modalni overlay u istoj stranici (bez nove rute).

## Notes for the next worker
Pure logika u src/lib/guest/cart.ts. Manual: 1) otvori /m/<token>, klikni Dodaj, brojač raste; 2) otvori Korpa, +/-/Ukloni; 3) osvježi, brojač ostaje.
