# Handoff: F042 — Kartice kategorija sa slikom

## Status
COMPLETE

## Assertions covered
AS-099: PASS — CategoryGrid renders each visible category as a card with an image (`data-testid="guest-category"`); supports both Supabase Storage https URLs and /galerija/ relative paths; 10 unit tests confirm rendering, image, placeholder, name, products, price, unavailable badge, description.
AS-101: PASS — `getVisibleCategories()` pure function + CategoryGrid both exclude categories with zero visible products; empty-state message shown in Serbian when no categories have products; 5 unit tests confirm hiding.
AS-066 (gostova polovina): PASS — 2 unit tests confirm `getVisibleCategories` preserves position order from the RPC; 1 e2e test (`test_AS_066_guest_sees_categories_in_owner_position_order_via_anon_route`) visits /m/[token] as anon (no service key) and verifies category order matches owner-set position values.

## Files changed
src/lib/guest/categories.ts (new)
src/components/guest/category-grid.tsx (new)
src/app/m/[token]/page.tsx (modified — replaced inline category+product loop with <CategoryGrid>)
tests/e2e/AS-066.spec.ts (modified — added F042 guest half describe block)
tests/unit/AS-099-AS-101-category-grid.test.tsx (new — 27 unit tests)

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npx vitest run tests/unit/AS-099-AS-101-category-grid.test.tsx` (0 — 27/27 passed)
`npm run test` (0 — 110 test files, 754 tests passed; coverage: statements 93.99%, branches 90.61%, functions 92.62%, lines 94.89% — all above 90% threshold)
`git push origin main` (0 — 2 commits: feat(F042) + fix for e2e table insert)
GitHub Actions run 49419689192 (fix commit) — both `verify` and `e2e` jobs: SUCCESS; run 49418297565 (feat commit) failed only on e2e due to missing `tables.number` in insert (fixed in follow-up commit)
Supabase MCP `mcp__supabase__execute_sql` — verified `get_guest_menu` sorts by `position, name` (confirmed `has_position_sort=true`)
Supabase MCP `mcp__supabase__execute_sql` — verified `tables.number` is NOT NULL with no default; `tables.token` has default `private.new_table_token()`

## Decisions made
- Extracted inline category+product rendering from `page.tsx` into `CategoryGrid` component in `src/components/guest/category-grid.tsx` as spec required.
- Added `src/lib/guest/categories.ts` with pure functions `getVisibleCategories` and `getCategoryProducts` to satisfy the clarification "Logika izdvojena u src/lib čiste funkcije".
- CategoryGrid renders a placeholder div (`data-testid="category-image-placeholder"`) when `image_url` is null, to allow testing without depending on a real image.
- The page already imported `gt` for error states; kept the import — only `formatPrice` was removed (now in CategoryGrid).
- Used `tables.number: 1` in the e2e test and let `token` auto-generate via `private.new_table_token()` (the DB default), then fetched the generated token for the guest route URL — matching the pattern in AS-085.spec.ts.
- Both Supabase Storage URLs (https://...) and /galerija/... relative paths work because plain `<img src="...">` resolves both.

## Out-of-scope work needed
- F137 (owner panel categories page) has not been built yet. When it is, the sort order used there (`position, created_at, id`) should be verified to match the guest sort (`position, name`) so AS-066 is fully consistent.
- The `get_guest_menu` RPC sorts products by `position, name` within each category. No test currently verifies product ordering within a category from the guest route — could be added as a separate assertion.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Rendered a `category-image-placeholder` div (not an img) when `image_url` is null, to allow DOM testing. The spec said cards with image; for no-image categories, a placeholder div preserves the card structure without a broken img.

## Notes for the next worker
- Run `npm run test` before modifying anything in `src/lib/guest/` — the new `categories.ts` has 90%+ coverage and must stay above threshold.
- The e2e AS-066 guest test requires `SUPABASE_SECRET_KEY` (admin client for setup) and a running app. It is skipped when that env var is absent (non-CI dev).
- The `tables` schema has `number INTEGER NOT NULL` with no default — always supply `number` when inserting tables in tests.
- MCP tools used: `mcp__supabase__execute_sql` (verify get_guest_menu sort order and tables schema).
- GitHub Actions run URL for the fix commit: https://github.com/lukanisavic/QR_Order_Easy/actions/runs/49419689192
