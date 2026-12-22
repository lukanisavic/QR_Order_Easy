# Handoff: F174 — Slike čuvati kao putanju u Storage-u (M7 scr.2 FU-5)

## Status
COMPLETE

## Assertions covered
AS-156: PASS — live test: owner PATCH venues.logo_url with evil.example URL (own venue id + uuid), own public URL, leading slash, ".." all rejected; own path accepted. Failed before migration (evil host accepted).
AS-067: PASS — live test: categories.image_url evil host with own category id, full public URL, other-venue/category/folder paths rejected; own path accepted; upload e2e/unit updated to paths.
AS-068: PASS — all 16 gallery paths accepted, arbitrary /galerija rejected; new unit test asserts the SQL gallery whitelist equals keys in gallery.ts.

## Files changed
supabase/migrations/20261231150000_image_path_only_checks.sql
src/lib/storage/stored-image.ts
src/lib/guest/resolve.ts
src/lib/menu/category-image.ts
src/lib/venue/settings.ts
src/app/panel/kategorije/actions.ts
src/app/panel/kategorije/image-action.ts
src/app/panel/podesavanja/actions.ts
src/components/admin/venue-menu-section.tsx
src/components/panel/categories-section.tsx
src/components/panel/qr-pdf-section.tsx
src/components/panel/venue-settings-section.tsx
tests/unit/AS-067-AS-068-AS-156-category-image-url-live.test.ts
tests/unit/AS-155-AS-156-AS-157-venue-settings-live.test.ts
tests/unit/AS-155-venue-settings-actions.test.ts
tests/unit/AS-155-venue-settings-logic.test.ts
tests/unit/AS-068-gallery-sql-whitelist.test.ts
tests/unit/AS-156-AS-067-AS-068-stored-image.test.ts
tests/e2e/AS-067.spec.ts
tests/e2e/AS-098-guest-branding.spec.ts
tests/e2e/AS-155-AS-156-AS-157-guest-venue-settings.spec.ts
missions/20261212-224210/handoffs/F174-handoff.md

## Commands run
Supabase MCP execute_sql: count non-null logo_url / image_url (0 / 0, before and right before apply)
`npx vitest run` two live tests before migration (failed on evil.example: proof new tests fail without fix)
Supabase MCP execute_sql DO block drop+add new constraints then RAISE (rolled back, clean)
Supabase MCP apply_migration image_path_only_checks (ok; single history entry 20261222134816 = repo file 20261231150000, identical content)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (0) — 216 files, 1540 tests, branches 92.57%; first CI run failed on one env-dependent unit test (fixed, rerun)
Supabase MCP leftover query: no test data from this run (only older pre-existing test-f* venues / 2 old storage objects)

## Decisions made
- Option (a): DB stores only paths. CHECKs now: logo `^<venue_id>/logo/<uuid>.(jpg|png|webp)$`, category `^<venue_id>/categories/<category_id>-<uuid>.ext$` or `/galerija/<key>.webp` (explicit 16 keys). No host in DB, so same migration works locally, CI and prod.
- Public URL is built in the app (src/lib/storage/stored-image.ts) from NEXT_PUBLIC_SUPABASE_URL at every read site (guest via resolveState, panel categories, admin menu, settings, QR PDF). get_guest_menu is unchanged: it returns the stored path, the app converts. Chosen over editing the RPC because the DB has no environment host.
- storedImageUrl passes through values starting with "/" or http(s) (render tolerance); storedImagePath returns null for non-UUID-prefixed values so unknown values are never removed from Storage.
- Migration also converts any legacy URL rows to paths before adding constraints (0 rows live, so no-op).
- confirm actions write path to DB but still return the public URL to the UI.
- Demo seed and fixtures: no logo/image writes found besides e2e specs, which were updated.

## Out-of-scope work needed
- None. Old pre-existing test venues (test-f148, test-e2e-f47, etc.) and 2 old storage objects remain from earlier features; cleanup via scripts/test-data-rules.mjs if desired.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Left get_guest_menu RPC untouched and build URLs in the app (resolveState) rather than in SQL, since SQL cannot know the per-environment host.

## Notes for the next worker
Adding a gallery image still needs a migration extending the whitelist; the new unit test AS-068-gallery-sql-whitelist fails otherwise (it reads the newest migration containing categories_image_url_check). Tools: Supabase MCP execute_sql, apply_migration, list_migrations.
