# Handoff: F099 — Potvrda brisanja kategorije sa brojem proizvoda

## Status
COMPLETE

## Assertions covered
AS-181: PASS — dialog (already existed from F028/F032) states product count, confirm calls delete (cascade in DB); new tests added; orphan image cleanup added.

## Files changed
src/lib/menu/categories.ts
src/app/panel/kategorije/actions.ts
.github/workflows/ci.yml
tests/unit/AS-063-categories-logic.test.ts
tests/unit/AS-063-categories-manager.test.tsx

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0)
CI polled after push (see Notes)

## Decisions made
- Count dialog and cascade already existed; only added tests.
- Image cleanup is best-effort after successful DB delete; only paths inside the venue's own folder in venue-images (gallery URLs not matched, so untouched).
- CI: Start local Supabase retried up to 3 times with supabase stop --no-backup and growing pause, in both jobs.
- No schema change; no MCP use needed.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
Manual check: 1) open /panel/kategorije with a category having products; 2) click Obriši, dialog shows count; 3) confirm, category and products vanish.
CI on 8c918e7: verify and e2e both success (run 49169226352).
