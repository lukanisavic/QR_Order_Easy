# Handoff: F149 — Klik na kategoriju prikazuje njene proizvode

## Status
COMPLETE

## Assertions covered
AS-100: PASS — unit: klik na karticu prikazuje samo proizvode te kategorije sa nazivom, opisom, cijenom; e2e (desktop + pixel-7 specs) updated to click first.
AS-099: PASS — kartice (dugmad) sa slikom/placeholder-om, unit testovi zeleni.
AS-101: PASS — kategorija bez proizvoda se ne prikazuje, unit testovi zeleni.

## Files changed
src/components/guest/category-grid.tsx
messages/sr.json
messages/en.json
tests/unit/AS-099-AS-101-category-grid.test.tsx
tests/unit/AS-100-AS-079-AS-076-product-list.test.tsx
tests/unit/open-category-helper.ts
tests/unit/AS-102-AS-103-AS-104-AS-107-cart.test.tsx
tests/unit/AS-105-AS-106-cart-notes.test.tsx
tests/unit/AS-106-AS-107-AS-109-AS-110-AS-120-cart-state.test.tsx
tests/unit/AS-109-order-submit-ui.test.tsx
tests/unit/AS-110-AS-113-my-orders-ui.test.tsx
tests/helpers/open-category.ts
tests/e2e/ (guest specs: AS-087..., AS-100, AS-102, AS-105, AS-106, AS-108, AS-110, AS-111)

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) - 130 files, 865 tests passed
CI on 5d83e55 (verify, e2e): success

## Decisions made
- Selected category is local state in CategoryGrid; cart state lives in the parent so it is untouched.
- Browser back: history.pushState on open, popstate resets to cards; back button calls history.back().
- Card image alt is empty (name is the button label) to avoid duplicate accessible names.
- No DB change; Supabase MCP not needed.

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: Raw window.history.pushState instead of URL query param, to keep the page server component and cart untouched.

## Notes for the next worker
E2E specs use tests/helpers/open-category.ts (openCategory) to click the category card first.
