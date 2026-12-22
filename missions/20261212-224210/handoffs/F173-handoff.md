# Handoff: F173 — Zaključati URL slika kategorija i proizvoda

## Status
COMPLETE

## Assertions covered
AS-067: PASS — live test: direct owner PATCH of categories.image_url to external/other-bucket/other-venue/other-category/wrong-folder/data:/javascript: rejected; own storage URL accepted; existing upload e2e/unit unaffected.
AS-068: PASS — all 16 built-in gallery paths (/galerija/<key>.webp) accepted by the constraint (test iterates GALLERY); arbitrary /galerija paths rejected.
AS-156: PASS — same protection pattern as logo_url (F171), DB-level CHECK.

## Files changed
supabase/migrations/20261231140000_categories_image_url_check.sql
tests/unit/AS-067-AS-068-AS-156-category-image-url-live.test.ts
missions/20261212-224210/handoffs/F173-handoff.md

## Commands run
Supabase MCP execute_sql information_schema scan: only image URL columns are categories.image_url and venues.logo_url (products have no image column)
Supabase MCP execute_sql select non-null categories.image_url: 0 rows (no NOT VALID needed)
`npx vitest run tests/unit/AS-067-AS-068-AS-156-category-image-url-live.test.ts` before migration (1, failed on evil.example update — proof)
Supabase MCP execute_sql DO block adding the constraint then RAISE (rolled back proof, constraint adds cleanly)
Supabase MCP apply_migration categories_image_url_check (ok; single history entry 20261222124759, content identical to repo file)
`npx vitest run tests/unit/AS-067 tests/unit/AS-068` (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (0) — 214 files, 1535 tests, branches 92.44%

## Decisions made
- CHECK constraint (can see venue_id and id): null | http(s)://<host>/storage/v1/object/public/venue-images/<venue_id>/categories/<category_id>-<uuid>.(jpg|png|webp) | /galerija/<one of 16 gallery keys>.webp. Category id must equal the row's own id, venue id the row's own venue_id.
- http and https both allowed (CI local Supabase uses http).
- Products have no image column, so nothing to lock there.
- E2E specs/seed checked: they write only /galerija/*.webp or storage-confirmed URLs (AS-099 spec uses /galerija/kafa|sokovi|pice|pivo), all pass the rule; no fixture changes needed. Demo seed writes no image_url.
- Gallery list is hard-coded in SQL; the live test iterates GALLERY so adding a gallery image without a new migration fails the test.

## Out-of-scope work needed
- None. Note: adding a new gallery image requires a migration extending the constraint.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: CHECK with explicit gallery key list rather than a generic /galerija/*.webp pattern, to keep the allow-list exact.

## Notes for the next worker
Tools used: Supabase MCP execute_sql, apply_migration, list_migrations. Test data: test-f173 users/venues are deleted in afterAll; leftover query run at the end (see commit note).
