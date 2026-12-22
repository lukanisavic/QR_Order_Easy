# Handoff: F171 — Zaključati venues.logo_url na sopstveni Storage

## Status
COMPLETE

## Assertions covered
AS-156: PASS — live test: direct owner PATCH of logo_url to external/other-bucket/other-venue/javascript: URL is rejected; own venue-images logo URL and null accepted; existing upload/replace/remove flow test still passes.

## Files changed
supabase/migrations/20261231110000_venues_logo_url_check.sql
tests/unit/AS-155-AS-156-AS-157-venue-settings-live.test.ts
tests/e2e/AS-098-guest-branding.spec.ts
missions/20261212-224210/handoffs/F171-handoff.md

## Commands run
`npx vitest run tests/unit/AS-155-AS-156-AS-157-venue-settings-live.test.ts` before migration (1, new test failed: evil URL stored)
Supabase MCP apply_migration venues_logo_url_check (ok; then second migration venues_logo_url_check_allow_http_local because CI local Supabase serves http URLs); execute_sql count of non-null logo_url = 0 violators
`npx vitest run` affected files after migration (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (0) — 213 files, 1521 tests, branches 92.34%

## Decisions made
- Used a CHECK constraint (not a guard trigger): logo_url null or `http(s)://<host>/storage/v1/object/public/venue-images/<venue_id>/logo/<lowercase-uuid>.(jpg|png|webp)`; venue id compared to row id so a foreign venue's path is rejected. Same path regex the app already uses (logoPathRegex).
- Live DB had 0 venues with a non-null logo_url, so no NOT VALID needed; demo venue unaffected. No superadmin flow sets logo_url (grep of src).
- Proof test fails without fix: ran new test before applying migration; failed on the evil.example update.
- Migration applied via MCP (name venues_logo_url_check; version stamp differs from file name, content identical).

## Out-of-scope work needed
- categories.image_url (and products image_url if present) have the same weakness: owner can write any URL via PostgREST. Not trivial (paths are `<venue>/categories/<uuid>-<uuid>.webp`, products differ); see followup.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: CHECK constraint chosen over SECURITY DEFINER function to keep the existing confirm action unchanged.

## Notes for the next worker
SUGGESTED FOLLOWUP: add CHECK constraints for categories.image_url and products image/photo URL columns restricting to the project's venue-images public URL prefix with the venue's own `<venue_id>/categories/...` (resp. products) path; first verify live rows (2 storage objects exist under categories) satisfy it, add live tests with direct PostgREST update rejected.
Test data: no leftover test venues/users from this work (older test-f*/test-e2e-* venues from earlier features remain; not mine). No background processes left.

E2E AS-098 logo test inserted a data: URL logo; updated to use own-storage URL with explicit venue id (CI e2e failure on first push).

CI note: verify on 95f0257 failed once on unrelated flaky tests/unit/AS-155-venue-settings-ui.test.tsx (second click while first update pending; passes 3/3 locally); re-triggered with an empty commit. e2e passed on 95f0257.
