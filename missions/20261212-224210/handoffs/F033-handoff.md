# Handoff: F033 — Promjena cijene i sakrivanje proizvoda

## Status
COMPLETE

## Assertions covered
AS-072: PASS — quick price edit persists; guest-visible query (is_hidden=false) returns new price (unit + Playwright e2e)
AS-074: PASS — hide sets is_hidden=true, guest-visible query returns nothing (unit + e2e)
AS-075: PASS — show sets is_hidden=false, guest-visible query returns product again (unit + e2e)

## Files changed
src/lib/menu/products.ts
src/app/panel/proizvodi/actions.ts
src/components/panel/products-manager.tsx
src/components/panel/products-section.tsx
messages/sr.json
messages/en.json
tests/e2e/AS-072.spec.ts
tests/unit/AS-072-products-patch-logic.test.ts
tests/unit/AS-072-products-patch-action.test.ts
tests/unit/AS-072-products-quick-ui.test.tsx
tests/unit/AS-070-products-manager.test.tsx
tests/unit/AS-070-products-section.test.tsx
tests/unit/AS-063-categories-section.test.tsx
tests/unit/AS-068-gallery-action.test.ts

## Commands run
`npx vitest run --coverage` (0 after fix of section test cleanup)
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npx playwright test tests/e2e/AS-072.spec.ts tests/e2e/AS-070.spec.ts` (0, 4 passed, desktop + pixel-7)
CI run 49151973262 on 4b22068 (jobs verify + e2e) success

## Decisions made
- No new migration: products.is_hidden already exists (F058 menu schema); owner UPDATE RLS already allows it, staff blocked by products_guard trigger. No RLS change, so ci-rls-mutation.sh untouched.
- Separate patch actions (updateProductPriceAction, setProductHiddenAction) with narrow ProductPatchDeps; both filter by id AND venue_id, owner-only, revalidate /panel/proizvodi only.
- Guest menu does not exist yet (F042/F043); "guest sees" is verified via the DB query a guest read must use (is_hidden=false). F043 must filter is_hidden=false and read fresh (no cache).
- Hidden products stay visible to the owner with a "Sakriven" badge and Prikaži button.
- Coverage reserve: added tests for categories-section.tsx and selectGalleryImageAction (image-action.ts).

## Out-of-scope work needed
F043 guest products must filter is_hidden=false and not cache (dynamic read).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Verified guest visibility through DB query rather than guest UI because guest pages are not built yet.

## Notes for the next worker
Manual 3-step check (done by e2e on local server): 1) owner opens /panel/proizvodi, "Brza izmjena cijene", enters 2,70, saves -> row shows 2,70 €; 2) click Sakrij -> badge Sakriven, DB is_hidden=true; 3) click Prikaži -> badge gone. No MCP tools used (not required).
