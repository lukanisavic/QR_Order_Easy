# Handoff: F032 — Proizvodi: dodaj, izmijeni, obriši

## Status
COMPLETE

## Assertions covered
AS-070: PASS — unit (logic, action, manager, section) + e2e: owner adds product with name, optional description, price, category
AS-071: PASS — price parser/zod rejects 0, negative, >2 decimals, text, empty; UI shows field error, nothing written (unit + e2e)
AS-073: PASS — delete behind confirmation dialog, row permanently gone from DB (unit + e2e)
AS-076: PASS — formatPrice gives "3,50 €"; list shows it (unit + e2e)

## Files changed
src/lib/format/price.ts
src/lib/menu/products.ts
src/app/panel/proizvodi/page.tsx
src/app/panel/proizvodi/actions.ts
src/components/panel/products-section.tsx
src/components/panel/products-manager.tsx
messages/sr.json
messages/en.json
tests/unit/AS-076-price-format.test.ts
tests/unit/AS-070-products-logic.test.ts
tests/unit/AS-070-products-action.test.ts
tests/unit/AS-070-products-manager.test.tsx
tests/unit/AS-070-products-section.test.tsx
tests/unit/AS-034-area-pages.test.tsx (added mock for products-section, same as categories-section)
tests/e2e/AS-070.spec.ts
missions/20261212-224210/handoffs/F032-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 531 tests, branches 90.78%
`npx playwright test tests/e2e/AS-070.spec.ts` (0) — pixel-7 and desktop-chromium passed
GitHub Actions run on HEAD cfdd450: verify success, e2e success

## Decisions made
- Same pattern as categories (F028): pure logic in src/lib/menu/products.ts with injected deps, thin Server Actions, server component for reading.
- react-hook-form is not installed in the repo; used plain React state + the shared zod schema (as categories-manager does).
- Price accepts "3,5" or "3.50"; max 99999.99 (DB is numeric(10,2) with check price > 0); formatPrice uses a normal space and dot thousands separator.
- No DB migration needed: products table and owner-only RLS already exist (F009/F011); every write is also filtered by venue_id and the category must belong to the venue. No MCP use required (registry: none for this feature).
- Edit support included (feature title: izmijeni) even though no assertion covers it.

## Out-of-scope work needed
- Hide/unavailable toggles, product ordering (other features).
- Prices in guest menu/cart/orders must use formatPrice from src/lib/format/price.ts to satisfy AS-076 "everywhere".
- Global branch coverage is close to the 90% threshold (categories-section and kategorije/image-action have low coverage).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: used plain state instead of react-hook-form (not a dependency) to avoid adding a package.

## Notes for the next worker
Manual check (3 steps, local server): 1) log in as owner, open /panel/proizvodi, add "Espreso" 3,5 in a category -> row shows "3,50 €"; 2) try price 0 / 3,456 -> field error; 3) delete with confirmation -> row gone. Covered by tests/e2e/AS-070.spec.ts, which also checks another venue's product is untouched.
