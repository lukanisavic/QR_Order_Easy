# Handoff: F138 — Upload slike koji radi i na Vercelu (limit 4,5 MB)

## Status
COMPLETE

## Assertions covered
AS-067: PASS — unit (logic, action, client, panel) + e2e (desktop + pixel-7): 4,9 MB real PNG uploads, Next.js POSTs < 1 MB
AS-069: PASS — 5,1 MB and non-image get Serbian messages; server removes non-image/oversized objects

## Files changed
next.config.ts
src/lib/menu/category-image.ts
src/lib/menu/category-image-client.ts
src/lib/menu/image-compress.ts
src/app/panel/kategorije/image-action.ts
src/components/panel/categories-panel.tsx
src/components/panel/categories-section.tsx
tests/unit/AS-067-category-image-logic.test.ts
tests/unit/AS-067-category-image-action.test.ts
tests/unit/AS-067-category-image-client.test.ts
tests/unit/AS-067-categories-panel.test.tsx
tests/unit/AS-063-categories-section.test.tsx
tests/e2e/AS-067.spec.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — coverage 94.9% lines, 90.42% branches
`npm run build` (0)
`npx playwright test tests/e2e/AS-067.spec.ts` (0) — 2 passed

## Decisions made
- Browser compresses (canvas, longest side 1600 px, WebP, quality 0.85/0.7/0.55 until <= 5 MB), uploads straight to Storage `venue-images/<venueId>/categories/<categoryId>-<uuid>.webp` with the user's session; storage RLS (owner + venue_is_live) guards writing.
- `uploadCategoryImageAction` replaced by `confirmCategoryImageAction({categoryId, path})`: checks owner, path regex (own venue folder, this category), category exists, downloads object and checks size + magic bytes + extension match; removes bad objects; then sets image_url and deletes old object.
- Removed the 6 MB `serverActions.bodySizeLimit` from F134 (back to default 1 MB) so the e2e proves nothing large goes through Next.
- Client still checks original type/size (5 MB), so 5,1 MB and wrong types get the Serbian message before any upload; undecodable "images" give imageBadType.
- Superadmin editor has no upload UI (only displays image_url), so nothing to change there.
- Disabled-venue owner: storage policy denial (403) mapped to "forbidden"; policy itself already covered by AS-068-storage-venue-live test (not duplicated in e2e).

## Out-of-scope work needed
- Optional: e2e login as suspended-venue owner attempting upload (currently covered at policy level + unit mapping).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: dropped the 6 MB Server Action limit rather than keeping it, since no action carries large bodies anymore.

## Notes for the next worker
- Client flow lives in `src/lib/menu/category-image-client.ts`; wired by `src/components/panel/categories-panel.tsx` (client component) used from `categories-section.tsx`.
- No MCP calls were needed (no schema changes; existing storage policies relied on).
- CI status not checked (not pushed).
