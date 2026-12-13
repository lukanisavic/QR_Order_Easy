# Handoff: F030 — Upload slike kategorije

## Status
COMPLETE

## Assertions covered
AS-067: PASS — unit (logic, action, component) + Playwright: owner uploads PNG, preview shown, image_url saved, public URL returns 200
AS-069: PASS — >5 MB, GIF, fake content type, missing file rejected with Serbian message client-side and server-side; nothing uploaded

## Files changed
supabase/migrations/20261213180000_storage_venue_images.sql
src/lib/menu/category-image.ts
src/app/panel/kategorije/image-action.ts
src/components/panel/categories-manager.tsx
src/components/panel/categories-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-067-category-image-logic.test.ts
tests/unit/AS-067-category-image-action.test.ts
tests/unit/AS-067-category-image-component.test.tsx
tests/e2e/AS-067.spec.ts

## Commands run
`npm test` / `npx vitest run` (0) — 72 files, 463 tests passed
`npm run lint` (0)
`npx tsc --noEmit` (0)
`npx playwright test tests/e2e/AS-067.spec.ts` (0) — pixel-7 + desktop-chromium passed
Supabase MCP: list_migrations, apply_migration storage_venue_images (applied to live project)

## Decisions made
- Bucket `venue-images` (public read so guests can see images, 5 MB limit and jpeg/png/webp allowed types enforced by the bucket too). Object path `<venue_id>/categories/<categoryId>-<uuid>.<ext>`.
- storage.objects policies (select/insert/update/delete): owner of that venue folder or superadmin only. These are in the storage schema, so scripts/ci-rls-mutation.sh (public policies only) needed no change.
- Upload goes through a Server Action using the user's session (RLS applies); server validates type, size (real bytes), and magic bytes; category must belong to actor's venue. Old image object is removed after successful replacement; on DB update failure the new object is removed.
- image_url stores the public URL.

## Out-of-scope work needed
- Product images (later feature) can reuse the bucket and `uploadCategoryImage` pattern (folder `<venue_id>/products/`).
- Guest menu should render `categories.image_url`.
- Deleting a category leaves its image object in storage (orphan); a cleanup could be added to the delete action.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Public bucket (guest menu needs unauthenticated image display); write access restricted by policies.

## Notes for the next worker
- Manual scenario: 1) open /panel/kategorije, click "Postavi sliku"; 2) pick a PNG, see preview, press "Sačuvaj sliku"; 3) thumbnail appears; a >5 MB file or GIF shows an error.
- E2E cleans up venue, category, user and uploaded objects in finally.
