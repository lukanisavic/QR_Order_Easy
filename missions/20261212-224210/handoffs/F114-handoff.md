# Handoff: F114 — Status lokala u RLS pravilima (fail closed)

## Status
COMPLETE

## Assertions covered
AS-039: PASS — live test: owner and staff of a disabled venue get 0 rows / write denied on every table via REST, and regain access when set back to active; unit gate tests updated
AS-029: PASS — pending venue owner/staff blocked in DB (live) and via real requireRole("panel") (live server test); unknown status/role fail closed (unit)
AS-045: PASS — rejected venue owner/staff blocked in DB (live); real requireRole redirect to /na-cekanju (live)
AS-057: PASS — orders RLS suites still green after policy rewrite (fixtures use active venues)
AS-058: PASS — menu RLS suites still green
AS-059: PASS — staff isolation suites still green

## Files changed
supabase/migrations/20261213130000_rls_venue_status.sql
src/lib/auth/venue-access.ts
src/lib/auth/venue-access.server.ts
src/lib/auth/roles.ts
tests/unit/AS-029-rls-venue-status.test.ts
tests/unit/AS-029-venue-access.test.ts
tests/unit/AS-029-venue-access-server.test.ts
tests/unit/AS-039-disabled-gate.test.tsx
tests/unit/AS-060-rls-isolation.test.ts
tests/unit/AS-081-rls-policies.test.ts
missions/20261212-224210/handoffs/F114-handoff.md

## Commands run
Supabase MCP apply_migration rls_venue_status (ok)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0)

## Decisions made
- Added private.venue_is_live() (security definer, search_path '', true only for trial/active) and ANDed it into owner/staff branches of all policies on categories, products, tables, orders, order_items, service_requests, plus venues_update. Superadmin branch untouched.
- venues_select and profiles_select deliberately unchanged: getVenueAccess must read the user's own venue status to redirect pending/rejected/disabled users; the live test asserts the status stays readable.
- resolveVenueAccess lists trial/active explicitly with an exhaustive never default returning no-profile (fail closed). homeFor sends owner to /panel, staff to /osoblje, unknown role to /prijava.
- Deleted requirePanelAccess and panelRedirectFor (dead code); tests now use the real requireRole / guardRedirect.
- Existing live fixtures created pending venues (default); they now create active venues since pending is correctly blocked.
- Verified via Supabase MCP apply_migration to live project; local Docker not available so CI local stack applies the same migration file.

## Out-of-scope work needed
FU-3 (RLS isolation gaps) and FU-4 (real gate tests) are separate features (F115, F116).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: left venues SELECT policy open for own venue regardless of status so the app can read status.

## Notes for the next worker
Venues now default to pending; any live test needing owner/staff access must create the venue with status active/trial.

## CI result
GitHub Actions run 49087255065 on the F114 commit: `verify` job SUCCESS. `e2e` job failed at step "Run supabase/setup-cli@v1" with "Failed to resolve latest Supabase CLI release: rate limit exceeded" (GitHub API rate limit, before any project code ran). Re-run was not possible (token returns 403 on rerun). Suggested hardening: pin `version:` for supabase/setup-cli in .github/workflows/ci.yml (and pass `github-token`) to avoid this flake; or re-trigger the run.
