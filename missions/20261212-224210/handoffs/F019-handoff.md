# Handoff: F019 — Izbor jezika panela (srpski/engleski)

## Status
COMPLETE

## Assertions covered
AS-162: PASS — layouts of admin/panel/osoblje render header switch with Serbian selected; no cookie resolves to sr (unit)
AS-163: PASS — click on English sets NEXT_LOCALE cookie (1 year) and refreshes; en cookie yields English messages; invalid locale and failure handled (unit). Playwright spec written (tests/e2e/AS-162.spec.ts), not executed in this run.

## Files changed
src/components/panel/language-switch.tsx
src/app/admin/layout.tsx
src/app/panel/layout.tsx
src/app/osoblje/layout.tsx
tests/unit/AS-162-panel-language.test.tsx
tests/e2e/AS-162.spec.ts

## Commands run
`npx vitest run --coverage` (full: 214 pass, 2 live-DB timeouts in AS-057 under load; the file passes 4/4 in isolation)
`npx vitest run tests/unit/AS-162-panel-language.test.tsx` (0, 9 tests)
`npm test` (see above; unrelated flaky AS-057 live-DB timeouts)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- Reused existing LocaleSwitcher + setLocale cookie action (F005); added a header wrapper PanelLanguageSwitch placed in the three role layouts so it appears on every panel subpage.
- No DB/Supabase involvement, so no MCP used. Cookie is per-browser, so other venues/roles are unaffected.

## Out-of-scope work needed
- AS-057 live-DB tests can exceed the 30 s timeout under full-suite load; consider raising their timeout.
- Playwright e2e AS-162.spec.ts not run here (needs dev server).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Header placed in layouts rather than each page so all panel pages share it.

## Notes for the next worker
Manual check: 1) log in as owner at /prijava -> /panel shows "Odjavi se"; 2) click "English" in header -> text becomes "Log out"; 3) reload -> still English.
