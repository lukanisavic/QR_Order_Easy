# Handoff: F116 — Testovi pravog gate-a (FU-4)

## Status
COMPLETE

## Assertions covered
AS-029: PASS — live test calls the real requireRole("panel"/"osoblje") with real sessions for pending owner and pending staff; Playwright flow; staff text unit tests
AS-039: PASS — live requireRole for disabled owner and staff -> /iskljucen; afterLoginPath unit cases for disabled with next=/panel/...; Playwright with a really disabled venue (status set via admin client)
AS-045: PASS — live requireRole for rejected owner -> /na-cekanju; afterLoginPath rejected case; Playwright sees "Zahtjev nije odobren" at /panel

## Files changed
src/app/(auth)/na-cekanju/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-029-pending-page.test.tsx
tests/unit/AS-029-venue-access-server.test.ts
tests/unit/AS-039-after-login-blocked.test.ts
tests/e2e/AS-039.spec.ts
missions/20261212-224210/handoffs/F116-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0 on re-run of the single flaky file; full run had 1 transient failure in AS-062 anon_cannot_read_profiles, passes alone: 6/6)
`npm run build` (0)
`npx playwright test tests/e2e/AS-039.spec.ts --project=desktop-chromium` (0)

## Decisions made
- /na-cekanju shows a separate staff text (staffTitle/staffBody, sr + en: "Lokal još nije aktivan. Obratite se vlasniku.") for staff of pending/rejected venues; owners keep their text.
- /na-cekanju for an approved user now redirects via homeFor (staff -> /osoblje, previously always /panel).
- Live tests extended in the existing AS-029 server suite (staff users created via admin client with profile rows; venues set to pending/rejected/disabled/active).
- No Supabase MCP calls needed (no schema change).

## Out-of-scope work needed
- src/app/iskljucen/page.tsx already uses homeFor; nothing else. AS-062 anon_cannot_read_profiles is occasionally flaky under full parallel run (insert under load); consider retry or isolating.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: one shared staff message for pending and rejected venues, since the staff cannot act on either.

## Notes for the next worker
Venue status default is pending; fixtures needing access must use active/trial.
