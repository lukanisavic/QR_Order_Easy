# Handoff: F175 — Do not delete a logo the server may already have saved (M7 scr.2 FU-6)

## Status
COMPLETE

## Assertions covered
AS-156: PASS — unit tests: confirm throws after server saved keeps file and succeeds; unknown state keeps file; post-save cleanup failure keeps URL and file and reports ok. Full suite 1543/1543.

## Files changed
src/lib/venue/logo-client.ts
src/lib/venue/settings.ts
src/app/panel/podesavanja/actions.ts
src/components/panel/venue-settings-form.tsx
tests/unit/AS-156-logo-client.test.ts
tests/unit/AS-155-venue-settings-logic.test.ts
missions/20261212-224210/handoffs/F175-handoff.md

## Commands run
`npx tsc --noEmit` (0)
`npm run lint` (0)
`npm test` (vitest run --coverage; 216 files, 1543 tests) (0)
New tests run against stashed src: 3 failed (proof they fail without the fix)
No live DB writes, no migrations, no MCP calls; no leftovers.

## Decisions made
- uploadLogoDirect removes the object only on a completed `ok:false` result. If confirm throws, it calls new optional dep `readStoredLogo` (reads venues.logo_url, normalised to a path). Equal to new path -> ok (url null, form only uses ok); different -> remove; unreadable or dep missing -> keep object (orphan is safer than a dangling logo_url).
- Server: after setLogoUrl succeeds, old-object removal in confirmVenueLogo/removeVenueLogo is try/catch, and revalidatePath in logoRun is guarded, so nothing can turn a saved result into "generic".

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: when the post-throw re-read itself fails, keep the file and return generic.

## Notes for the next worker
Existing test "failed_or_throwing_confirm_removes_uploaded_object" now supplies readStoredLogo returning null for the throw case.
