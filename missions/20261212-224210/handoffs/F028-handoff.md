# Handoff: F028 — Kategorije: dodaj, izmijeni, obriši

## Status
COMPLETE

## Assertions covered
AS-063: PASS — unit (logic, action, component) + Playwright (desktop + pixel-7) owner creates category
AS-064: PASS — rename prefilled dialog, scoped by id + venue_id
AS-065: PASS — delete always confirms; with products dialog states count; cascade verified in e2e (products removed)

## Files changed
src/lib/menu/categories.ts
src/app/panel/kategorije/actions.ts
src/app/panel/kategorije/page.tsx
src/components/panel/categories-manager.tsx
src/components/panel/categories-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-063-categories-logic.test.ts
tests/unit/AS-063-categories-action.test.ts
tests/unit/AS-063-categories-manager.test.tsx
tests/unit/AS-034-area-pages.test.tsx (mock for server-only section)
tests/e2e/AS-063.spec.ts

## Commands run
`npm test` (0 for all F028 tests; one unrelated live test AS-024-register-owner-live flaked once and passed on rerun)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-063.spec.ts` (0, 2 passed)
CI run polled after push (see Notes)

## Decisions made
- Page wrapped in PageGuard; data loaded in a server component (CategoriesSection) inside Suspense with skeleton.
- Only owner of an "allowed" venue may mutate (server check) plus venue_id filter on every query plus existing RLS. No RLS change, no migration.
- Delete: always a confirmation dialog; with products it states the count and that products are deleted too (FUNKCIONALNE-ODLUKE #9); cascade via existing FK on delete cascade.
- Product count via PostgREST embed products(count).
- Name: trimmed, 1..60 chars, shared zod schema between form and server.
- New category position = max+1.

## Out-of-scope work needed
None. Drag-reorder of categories and images are not in this feature.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: react-hook-form is not a project dependency, so the dialog form uses local React state with the same shared zod schema instead of adding a new dependency.

## Notes for the next worker
- Manual scenario (done locally via Playwright): 1) log in as owner, open /panel/kategorije, add "Pića"; 2) rename to "Napici"; 3) with 2 products, delete shows "2 proizvoda", cancel keeps it, confirm removes category and products. Other venue's category untouched.
- Any test that renders a page importing CategoriesSection must mock it (server-only), see AS-034-area-pages.test.tsx.
- No MCP used (registry: none for this feature).
