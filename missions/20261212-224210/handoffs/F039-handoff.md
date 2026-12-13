# Handoff: F039 — Superadmin uređuje meni bilo kog lokala

## Status
COMPLETE

## Assertions covered
AS-054: PASS — unit (actor, server actions, section) + Playwright (desktop + pixel-7): superadmin adds/renames/deletes categories and adds/edits/deletes products of a chosen venue; other venue untouched.

## Files changed
src/lib/admin/menu-actor.ts
src/app/admin/lokali/[id]/meni/actions.ts
src/app/admin/lokali/[id]/meni/page.tsx
src/components/admin/venue-menu-section.tsx
src/components/admin/venues-section.tsx (link "Uredi meni")
src/components/panel/products-manager.tsx (optional categoriesHref prop)
messages/sr.json, messages/en.json
tests/unit/AS-054-menu-actor.test.ts, AS-054-menu-actions.test.ts, AS-054-menu-section.test.tsx
tests/e2e/AS-054.spec.ts

## Commands run
`npm test` (0) — 97 files, 636 tests pass
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-054.spec.ts` (0) — 2 passed (desktop-chromium, pixel-7)
Supabase MCP: not needed; existing RLS (20261213130000_rls_venue_status.sql) already allows superadmin on categories/products; no migration, no RLS change.

## Decisions made
- Reused CategoriesManager/ProductsManager unchanged (except optional `categoriesHref`), passing server actions bound to the venue id (`.bind(null, venueId)`).
- New admin actions: actor = superadmin only (resolveMenuActor, UUID-validated venue id); every query is scoped by venue_id; RLS stays second line of defence; revalidatePath only for that venue's menu page.
- Page uses PageGuard area="admin" and the section also calls requireRole("admin"); unknown venue or bad id -> notFound.
- Category image upload/gallery not exposed in the admin screen (optional in manager; outside AS-054).
- Manual 3-step verification (local dev server via Playwright): login as superadmin -> open /admin/lokali/<id>/meni -> add category + product, edit, delete with confirm.

## Out-of-scope work needed
- Category images (upload/gallery) for the admin menu editor if wanted.
- Venue list is not paginated-checked; link "Uredi meni" added on each venue card.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: skipped image actions in admin editor to keep scope to categories/products CRUD.

## Notes for the next worker
Screenshots not captured; Playwright e2e covers the flow. Both managers render an h1 (title) in addition to the page title.

## CI
Run 49167917025 on retrigger commit: verify success, e2e success. First run (091c53d) failed only at "Start local Supabase" (infra flake); rerun API returned 403 so an empty commit retriggered it.
