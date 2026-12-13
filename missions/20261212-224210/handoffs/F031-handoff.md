# Handoff: F031 — Ugrađena galerija slika kategorija

## Status
COMPLETE

## Assertions covered
AS-068: PASS — unit (select logic, component) + Playwright (pixel-7 + desktop-chromium): owner opens dialog, picks "Kafa", image shown, DB image_url = /galerija/kafa.webp, file served 200
AS-170: PASS — manifest test: 16 Unsplash images, each with author, profile link, photo link and license in IZVORI.md (kept in sync with manifest); files are WebP <= 800 px

## Files changed
public/galerija/*.webp (16 images)
public/galerija/IZVORI.md
scripts/build-gallery.ts
src/lib/menu/gallery.ts
src/lib/menu/category-gallery.ts
src/app/panel/kategorije/image-action.ts
src/components/panel/categories-manager.tsx
src/components/panel/categories-section.tsx
messages/sr.json
messages/en.json
supabase/migrations/20261213190000_storage_venue_images_live.sql
tests/unit/AS-170-gallery-manifest.test.ts
tests/unit/AS-068-gallery-select-logic.test.ts
tests/unit/AS-068-gallery-component.test.tsx
tests/unit/AS-068-storage-venue-live.test.ts
tests/e2e/AS-068.spec.ts

## Commands run
`npx tsx scripts/build-gallery.ts` (0) — downloaded 16 images, wrote IZVORI.md
`npx vitest run` (0) - 491 tests; one live registration test flaked once, passed on rerun
`npm run lint` (0), `npx tsc --noEmit` (0)
GitHub Actions run on HEAD e8816bb: verify success, e2e success
`npx playwright test tests/e2e/AS-068.spec.ts` (0) — 2 passed
Supabase MCP: apply_migration storage_venue_images_live (live), execute_sql on pg_policies (all four venue_images_* policies contain venue_is_live)

## Decisions made
- Gallery = Unsplash (non-premium, non-sponsored), 16 categories, 800 px WebP quality 78 (12-190 KB each). Manifest in src/lib/menu/gallery.ts is the single source of truth; the script and IZVORI.md derive from it.
- image_url for a gallery pick stores the relative path `/galerija/<key>.webp`; the server action accepts only a known key (never a URL). Old uploaded object is removed on replace; gallery paths are not treated as storage objects.
- Storage policies: owner branch of all four venue_images_* policies now also requires private.venue_is_live(); superadmin branch untouched. Policies are in the storage schema, so scripts/ci-rls-mutation.sh needs no change.
- Script is idempotent (skips existing files) and atomic (temp files renamed only after all downloads succeed; exit 1 on error).
- /panel/kategorije page already wrapped by the existing section/page guard; no new page.tsx added.
- CI first run failed on F030 AS-067 (desktop-chromium 720px viewport): the new gallery made the image dialog taller than the viewport; fixed by max-h-[90dvh] overflow-y-auto on that dialog.

## Out-of-scope work needed
- Guest menu should render categories.image_url (now either a Supabase URL or a relative /galerija path; both work in an img tag).
- tsx is used through npx for the script and is not in package.json devDependencies.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Used Unsplash's public search to choose photos; pinned by Unsplash file id in the manifest.

## Notes for the next worker
- Manual scenario: 1) open /panel/kategorije, click "Postavi sliku" on a category; 2) click a gallery tile (e.g. "Kafa"); 3) dialog closes and the thumbnail shows the picked image.
- Live storage test AS-068-storage-venue-live creates/cleans up its own venue, user and objects (prefix test-f031).
