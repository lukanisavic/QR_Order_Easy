# Handoff: F191 — Rejected route and superadmin category image

## Status
COMPLETE

## Assertions covered
AS-035: PASS — /odbijen redirects anonymous to /prijava; rejected-owner page + other roles redirected (tests/unit/AS-035-rejected-owner-page.test.tsx)
AS-067: PASS — superadmin upload confirm action scoped to chosen venue, non-superadmin forbidden (tests/unit/AS-067-AS-068-admin-category-image-action.test.ts)
AS-068: PASS — superadmin gallery select scoped to chosen venue, unknown key rejected (same file)

## Files changed
src/lib/auth/venue-access.ts
src/lib/auth/roles.ts
src/app/odbijen/page.tsx
src/app/odbijen/content.tsx
src/app/(auth)/na-cekanju/content.tsx
src/app/iskljucen/content.tsx
src/app/nalog/page.tsx
src/app/nalog/content.tsx
src/lib/menu/image-deps.ts
src/app/panel/kategorije/image-action.ts
src/app/admin/lokali/[id]/meni/image-actions.ts
src/components/admin/admin-categories-panel.tsx
src/components/admin/venue-menu-section.tsx
scripts/check-prerender-warnings.mjs
messages/sr.json, messages/en.json
tests (unit + e2e) updated/added: AS-029*, AS-034-roles, AS-035-rejected-owner-page, AS-039*, AS-043.spec, AS-161, AS-067-AS-068-admin-category-image-action

## Commands run
`npx tsc --noEmit` (0)
`npm run lint` (0)
`npm test` (0 after fixing AS-034-roles expectation; 1790/1791 first pass, then fixed and targeted rerun green)
Supabase MCP not needed: existing storage policies already allow superadmin (is_superadmin branch) insert/select/delete on venue-images (verified in migration 20261213190000).

## Decisions made
- Rejected owner now goes to new /odbijen (Rejected i18n namespace sr/en); rejected staff stays on /na-cekanju staff text; /na-cekanju redirects rejected owners to /odbijen.
- connection() + Suspense added to /na-cekanju, /iskljucen, /odbijen, /nalog (nalog moved to content.tsx); /odbijen and /nalog added to check-prerender-warnings ANON_ROUTES.
- Extracted buildImageDeps to src/lib/menu/image-deps.ts so owner and superadmin actions share logic; actor decides scope.
- Admin upload goes direct browser->Storage (same flow as owner); server only confirms path under chosen venue folder.
- Updated existing unit/e2e expectations from /na-cekanju to /odbijen for rejected owners.

## Out-of-scope work needed
Per-area translation bundles and NEXT_REDIRECT dev log noise (from F124 item 6) not done. e2e specs updated but not run locally (CI only).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Chose /odbijen as the rejected route name (spec allowed /status-lokala or /odbijen).

## Notes for the next worker
Full local `npm test` takes ~20 min. No test data created in the live DB by new tests (mock-based).
