# Handoff: F024 — Superadmin kreira lokal sa vlasnikom

## Status
COMPLETE

## Assertions covered
AS-050: PASS — unit (logika, akcija, forma) + Playwright (desktop i pixel-7): lokal kreiran sa statusom trial (~30 dana), vlasnik (role owner) vezan za lokal, vlasnik se odmah prijavljuje u /panel.

## Files changed
src/lib/auth/register-owner.ts (opcioni 3. parametar `opts.approvedTrialEndsAt`, unazad kompatibilno)
src/lib/admin/create-venue.ts
src/app/admin/lokali/novi/actions.ts
src/app/admin/lokali/novi/page.tsx
src/app/admin/lokali/novi/create-venue-form.tsx
src/app/admin/layout-content.tsx (link "Novi lokal" u navigaciji)
messages/sr.json, messages/en.json
tests/unit/AS-050-create-venue.test.ts, AS-050-create-venue-action.test.ts, AS-050-create-venue-form.test.tsx
tests/e2e/AS-050.spec.ts

## Commands run
`npm test` (0) — 55 files, 360 tests passed
`npx tsc --noEmit` (0)
`npm run lint` (0)
`npx playwright test tests/e2e/AS-050.spec.ts` (0) — 2 passed

## Decisions made
- Ponovo iskorišten registerOwner (isti rollback bez siročadi, ista zod šema) uz opcioni parametar da se lokal odmah kreira kao `trial` sa trial_ends_at = +30 dana.
- Provjera uloge superadmin na serveru prije korištenja admin klijenta; RLS nije mijenjan (nema novih migracija).
- Forma koristi useActionState kao registracija (react-hook-form nije u projektu).
- Nema throttle-a na ovoj akciji (samo superadmin može pozvati).
- Supabase MCP nije korišten (nema promjena šeme).

## Out-of-scope work needed
Nema.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: react-hook-form izostavljen zbog konzistentnosti sa postojećom formom registracije.

## Notes for the next worker
Next dev server ispisuje postojeće upozorenje o prerenderu u src/app/panel/layout.tsx (nije vezano za F024).
