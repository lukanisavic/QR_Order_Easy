# Handoff: F131 — Streamed-guard leak tests and per-page guards

## Status
COMPLETE

## Assertions covered
AS-037: PASS — e2e (tests/e2e/AS-037.spec.ts) logs in as owner and staff, requests /admin, /admin/lokali/novi, /admin/lokali/<id>/lozinka and asserts the HTML has no admin markers or venue name; a superadmin control proves the markers are visible when allowed. Mutation check (guards removed) made it fail. Unit walker test tests/unit/AS-037-page-guards.test.ts forces every page.tsx under admin/panel/osoblje to call requireRole or use PageGuard.
AS-169: PASS — check-prerender-warnings.mjs hardened (port in use, dev exit before ready, any 5xx, logged-in owner/staff/superadmin requests, scans next build output, awaits process-tree kill). Passes with zero warnings after fixing real warnings it exposed for logged-in users.
AS-038: PASS — e2e requests /panel and all six owner subpages as staff and asserts no panel markers; also disabled and pending owners get no panel content. Unit tests: PageGuard never returns children when requireRole rejects.

## Files changed
src/components/auth/page-guard.tsx
src/app/admin/page.tsx
src/app/admin/lokali/novi/page.tsx
src/app/admin/lokali/[id]/lozinka/page.tsx
src/app/admin/layout-content.tsx
src/app/panel/layout-content.tsx
src/app/osoblje/layout-content.tsx
src/app/panel/page.tsx
src/app/panel/{kategorije,podesavanja,proizvodi,statistika,stolovi,zaposleni}/page.tsx
src/app/osoblje/page.tsx
scripts/check-prerender-warnings.mjs
tests/e2e/AS-037.spec.ts
tests/unit/AS-037-page-guards.test.ts
tests/unit/AS-037-page-guard-component.test.tsx
tests/unit/AS-034-area-pages.test.tsx
tests/unit/AS-035-logout-layouts.test.tsx
tests/unit/AS-037-superadmin-account.test.tsx
tests/unit/AS-162-panel-language.test.tsx
missions/20261212-224210/handoffs/F131-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 63 files, 409 tests, coverage 95.5% statements
`npm run build` (0) — 0 route warnings
`node scripts/check-prerender-warnings.mjs` (0) — includes logged-in requests and build scan
`npx playwright test --project=desktop-chromium` (0) — 21 passed
Mutation run of AS-037.spec.ts with guards removed (failed as intended, then restored)

## Decisions made
- Page-level guard is a PageGuard component (Suspense + connection() + requireRole, children rendered only after the check). A bare `await requireRole` in a page triggered Date.now / uncached-data validation warnings for logged-in users.
- Layout contents got `await connection()` before requireRole: this removed Date.now() warnings that only show for logged-in requests (the old script was anonymous only, so never saw them).
- /admin searchParams now read inside a Suspense child (URL-data warning exposed once logged in).
- E2E markers are structural (data-area, data-testid, tags): plain titles like "Superadmin panel" appear in the i18n messages JSON sent to everyone, so they are not leaks.
- Measured: with the guards, wrong-role HTTP bodies contain no protected content (no leak found).
- Logged-in part of the check script is skipped locally without SUPABASE_SECRET_KEY, but is a hard failure in CI.

## Out-of-scope work needed
- /nalog (src/app/nalog/page.tsx) still emits the Date.now() prerender warning for logged-in users (it calls getVenueAccess outside a guard/Suspense). Fix with the same pattern, then add /nalog to the logged-in routes in the script.
- /iskljucen and /na-cekanju show Date.now() warnings when visited as the disabled/pending users (not exercised by the script).
- M4 feature specs should state: data-loading pages under /panel and /osoblje must be wrapped in PageGuard (enforced by tests/unit/AS-037-page-guards.test.ts).
- Wrong-role requests in dev log NEXT_REDIRECT "instant validation" noise; expected, not a bug.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Enforced the per-page rule with a vitest file walker instead of an ESLint rule (simpler, same effect).

## Notes for the next worker
No Supabase MCP calls were needed (no schema change). CI run result is recorded in the final report to the orchestrator.
