# Handoff: F139 — Sitne M4 popravke (#7)

## Status
COMPLETE

## Assertions covered
AS-088: PASS — PNG file name transliterates Serbian letters (Šank 3 -> qr-sank-3.png, Đakovo -> qr-djakovo.png); download/error tests still pass
AS-038: PASS — e2e staff/owner loop (tests/e2e/AS-037.spec.ts, F133) already has owner positive control + HTTP status; /panel/porudzbine exists (F062); not redone
AS-182: PASS — delete race (DB trigger P0001) maps to hasActiveOrders; orders_guard allows table_id->NULL/table_name change only from nested trigger context; real-DB tests

## Files changed
src/lib/qr/qr.ts
src/lib/qr/token.ts
src/lib/tables/tables.ts
src/lib/menu/categories.ts
src/lib/menu/image-deps.ts
src/lib/menu/category-image-client.ts
src/lib/demo/demo-venue.ts
src/app/panel/kategorije/actions.ts
src/app/admin/lokali/[id]/meni/actions.ts
src/components/panel/table-qr.tsx
src/components/panel/qr-pdf-section.tsx
src/components/panel/qr-pdf-export.tsx
src/components/panel/categories-manager.tsx
src/components/panel/categories-panel.tsx
src/components/admin/admin-categories-panel.tsx
messages/sr.json
messages/en.json
supabase/migrations/20261231250000_m4_hardening.sql
supabase/migrations/README.md
tests/helpers/svg-qr-raster.ts
tests/perf/guest-menu-lcp.spec.ts
tests/unit/AS-182-m4-hardening-live.test.ts
tests/unit/AS-088-qr-png.test.tsx
tests/unit/AS-096-screen-qr-decode.test.tsx
tests/unit/AS-183-bulk-tables-limit.test.ts
tests/unit/AS-082-tables-action.test.ts
tests/unit/AS-082-tables-logic.test.ts
tests/unit/AS-054-menu-actions.test.ts
tests/unit/AS-063-categories-logic.test.ts
tests/unit/AS-063-categories-manager.test.tsx
tests/unit/AS-090-qr-pdf-section.test.tsx
tests/unit/AS-066-guest-category-tiebreak-live.test.ts
tests/unit/AS-067-category-image-action.test.ts
tests/unit/AS-068-gallery-action.test.ts
tests/unit/AS-067-AS-068-admin-category-image-action.test.ts
missions/20261212-224210/handoffs/F139-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (full run locally: 7 failures found, all fixed and re-run individually green; AS-055/AS-024 live tests had remote-network timeouts and pass on rerun)
Supabase MCP: apply_migration m4_hardening (ok); execute_sql for leftover cleanup and verification (live DB: 1 venue, 3 users)
CI: GitHub Actions run 51604197997 on 715c37d: verify success, e2e success

## Decisions made
- Filename: Đ/đ mapped to Dj/dj before NFKD, then \p{M} stripped.
- Delete race: error code P0001 from the trigger maps to hasActiveOrders (exported helper isActiveOrdersTriggerError).
- orders_guard uses pg_trigger_depth() < 2 (depth is 1 inside the guard itself on a direct UPDATE, >=2 when called from the FK action or tables_before_delete); table_name is now guarded too. Verified live.
- Admin category delete now removes the Storage image (same deps as owner delete); removal/read errors are reported to Sentry, not swallowed (deleteCategory gets optional reportError). image-deps remove/download/currentUrl errors go to Sentry; client cleanup failure goes to Sentry.
- Product count dialog: shows a warning (countUnknown) when the fresh count fails, and ignores late responses for a previous row (request counter).
- PDF section: tables query error shows an inline alert + Sentry; revokeObjectURL delayed 60 s.
- TableQr: tableUrl wrapped; bad SITE_URL shows qrFailed and reports to Sentry. tableUrl requires https when NODE_ENV=production (http allowed only for localhost/127.0.0.1/[::1]).
- tables.token: instead of a CHECK (old 64-hex rows must stay valid) a BEFORE INSERT trigger forces the DB base62 default for logged-in users; service role may still set its own.
- categories unique(venue_id, position) deferrable initially deferred; position = 0 on insert is treated as "append" (trigger assigns max+1) so inserts without a position do not collide. Demo seed and perf test now use 1-based positions. The F145 tie-breaker live test was adapted (duplicate positions are now impossible; asserts 23505).
- AS-096 decode test now uses tests/helpers/svg-qr-raster.ts (general M/L/H/V/Z parser, explicit error on unknown commands).
- Misnamed test renamed (test_AS_083_null_existing_numbers_...); AS-183 locale test asserts exact messages.
- Migration applied via Supabase MCP once and README mapping updated.

## Out-of-scope work needed
- Local Playwright e2e was not run (slow, remote DB); CI runs both jobs.
- Deleting category images when a whole venue is deleted by superadmin is not covered.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: trigger-forced token default instead of a CHECK, because existing 64-hex tokens would violate a format CHECK on every update.
AUTONOMOUS_DECISION: position=0 means append (see Decisions) to keep the many tests/fixtures that insert categories without a position working under the new unique constraint.

## Notes for the next worker
- MCP used: Supabase apply_migration, execute_sql.
- Live DB was left clean (Caffe Bar Demo + 3 accounts); a leftover test-f16 venue from a timed-out run was deleted.
