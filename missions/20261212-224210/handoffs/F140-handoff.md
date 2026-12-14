# Handoff: F140 — Upload slike radi u Safariju/iPhoneu

## Status
COMPLETE

## Assertions covered
AS-067: PASS — unit (WebP->JPEG fallback, original fallback, extension from blob type, cleanup) + e2e on chromium, WebKit Desktop Safari and iPhone; big image URL fetched (200, image/*)
AS-069: PASS — bad type / >5MB / undecodable rejected, e2e green on all three projects

## Files changed
src/lib/menu/image-compress.ts
src/lib/menu/category-image-client.ts
src/lib/menu/category-image.ts
src/components/panel/categories-panel.tsx
playwright.config.ts
.github/workflows/ci.yml
tests/e2e/AS-067.spec.ts
tests/unit/AS-067-category-image-client.test.ts
missions/20261212-224210/handoffs/F140-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — coverage 93.97% stmts / 90.45% branches
`npx playwright install webkit` (0)
`npx playwright test AS-067 --project=desktop-chromium --project=desktop-safari --project=iphone` (0) — 3 passed

## Decisions made
- If WebP canvas encode returns another type (Safari PNG), switch to JPEG at the same quality ladder 0.85/0.7/0.55.
- Path extension derives from actual blob type (IMAGE_EXT, exported from category-image.ts); unknown type -> imageBadType, no upload.
- If compression fails (no ctx, bad blob, too large) and original is allowed type and <=5 MB, original is sent.
- Client best-effort removal (optional storageRemove dep) when confirm fails or throws; server also removes bad objects itself.
- Added webkit projects (desktop-safari, iphone) limited to AS-067.spec.ts; CI installs webkit and runs them.

## Out-of-scope work needed
None known. Storage delete policy for owner on client-side remove was not verified; failure is swallowed.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: iPhone project uses devices["iPhone 14"]; WebKit run in CI job alongside chromium.

## Notes for the next worker
Playwright WebKit installed locally (v2405). Supabase MCP not needed (no schema change).
