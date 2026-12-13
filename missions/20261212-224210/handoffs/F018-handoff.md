# Handoff: F018 — Promjena sopstvene lozinke

## Status
COMPLETE

## Assertions covered
AS-161: PASS — logika (re-autentikacija pa update), server action (provjera sesije/uloge), forma (toast, greške po polju), stranica i zaštita rute pokriveni jediničnim testovima.

## Files changed
src/config/site.ts
src/app/iskljucen/page.tsx
src/lib/auth/change-password.ts
src/lib/supabase/route-guard.ts
src/app/nalog/actions.ts
src/app/nalog/page.tsx
src/app/nalog/password-form.tsx
src/app/admin/page.tsx
src/app/osoblje/page.tsx
src/app/panel/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-039-disabled-gate.test.tsx
tests/unit/AS-161-change-password.test.ts
tests/unit/AS-161-change-password-action.test.ts
tests/unit/AS-161-change-password-ui.test.tsx

## Commands run
`npm test` (0) — 36 files, 207 tests passed, coverage 95.2% statements (includes build test AS-169)
`npm run lint` (0)
`npm run typecheck` (0)
`git push origin main` (see commit)

## Decisions made
- Shared route `/nalog` (all roles) instead of /panel/podesavanja/lozinka; added "/nalog" to PROTECTED_PREFIXES so the proxy sends anonymous users to /prijava; page also redirects non-allowed access (pending/disabled/rejected) via homeFor.
- Server action re-checks session server-side via getVenueAccess (allowed or superadmin only) before any auth call, then verifies the current password with signInWithPassword using the session email, then updateUser. Unexpected exceptions go to Sentry (no credential values).
- Min length 8 / max 72 identical to registration; extra rule: new must differ from current; confirm must match.
- Sonner Toaster (dark) mounted in the /nalog page, not the root layout, to keep scope small.
- site.ts now exports getSiteConfig() (reads env on every call, no fallbacks), whatsappLink/viberLink derived from phone digits. /iskljucen hides each contact whose env value is empty. Old `siteConfig` const removed (only used by /iskljucen and its test).
- Disabled.contact label changed to "Email"; added Disabled.phone. Link to /nalog added on admin, panel and osoblje home pages; panel/podesavanja placeholder left untouched (sync, no i18n).
- No MCP used (no live schema change).

## Out-of-scope work needed
- Playwright e2e flow for password change (needs a seeded test user and live Supabase); not added.
- Panel shells later should place a link to /nalog in the real navigation; /panel/podesavanja still an empty placeholder.
- Root layout has no global Toaster; later features needing toasts should mount it once there.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Used /nalog route shared by roles (task text allowed "shared /nalog"); did not run a live-server manual scenario because no test credentials were used; manual scenario: 1) log in, open /nalog via the "Promijeni lozinku" link; 2) enter wrong current password -> field error; 3) enter correct current + new + confirm -> dark toast "Lozinka je promijenjena."

## Notes for the next worker
- Supabase signInWithPassword in the action refreshes session cookies for the same user; harmless.
- Tests mock the supabase server client; no live DB writes were done.
