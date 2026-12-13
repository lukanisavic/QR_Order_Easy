# Handoff: F020 — Nalog superadmina

## Status
COMPLETE

## Assertions covered
AS-037: PASS — owner/staff/anonymous/pending are redirected from /admin layout (tests/unit/AS-037-superadmin-account.test.tsx, AS-034-roles, AS-035 layouts); superadmin enters and sees nav.

## Files changed
scripts/create-superadmin.ts
src/lib/auth/create-superadmin.ts
src/app/admin/layout.tsx
messages/sr.json
messages/en.json
package.json
tsconfig.json
tests/unit/AS-037-superadmin-account.test.tsx
tests/unit/AS-035-logout-layouts.test.tsx
tests/unit/AS-162-panel-language.test.tsx
missions/20261212-224210/handoffs/F020-handoff.md

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0) — 44 files, 301 tests pass; coverage 97.8/95.7/96.0 (thresholds 90)
`node scripts/create-superadmin.ts` (0) — created superadmin on live project from .env; rerun printed "already exists" (idempotent)
Supabase MCP execute_sql: exactly 1 profile with role superadmin, venue_id null.
CI: see Notes.

## Decisions made
- Guard (requireRole("admin")/guardRedirect) already existed from F016; this feature adds the account script, pure logic in src/lib/auth/create-superadmin.ts (no "@" imports so Node runs it directly), and the admin nav.
- Script runs via `npm run create-superadmin` (Node native TS; added allowImportingTsExtensions to tsconfig so typecheck accepts the .ts import).
- Missing/invalid env: error names variable only, never values. Rerun is a no-op; a username held by a non-superadmin is refused; profile failure rolls back the auth user.
- Layout now uses getTranslations; updated AS-035 and AS-162 test mocks accordingly.
- Side effect: script was executed once against the live project (intended by the feature); one superadmin exists.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Manual 3-step verification done as script run -> rerun -> MCP check instead of browser screenshot.

## Notes for the next worker
Manual scenario: 1) npm run create-superadmin; 2) log in with SUPERADMIN_USERNAME at /prijava, lands on /admin with nav; 3) owner login opening /admin is redirected to /panel.
