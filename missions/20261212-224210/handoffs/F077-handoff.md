# Handoff: F077 — Sekcija „Šta dobijate“

## Status
COMPLETE

## Assertions covered
AS-006: PASS — unit tests (sr order of 5 headings, icons, en, i18n completeness) pass; Playwright spec added (not run locally, runs in CI e2e if configured)

## Files changed
src/components/landing/features.tsx
src/lib/landing/features.ts
src/app/(marketing)/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-006-features.test.tsx
tests/e2e/AS-006-features.spec.ts
missions/20261212-224210/handoffs/F077-handoff.md

## Commands run
`npx vitest run --coverage` (full suite; 1574 passed, 1 file failed: AS-034-roles-live flaky live-DB)
`npx vitest run tests/unit/AS-034-roles-live.test.ts tests/unit/AS-006-features.test.tsx` (0)
`npx tsc --noEmit` (0)
`npm run lint` (0)

## Decisions made
- Static server component reusing LANDING_ICONS (menu, qr, bell, chart, staff); data in src/lib/landing/features.ts as pure list.
- Static marketing content: no DB, no failure/empty states apply; side effects limited to landing page + messages.

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: Failure/side-effect DoD tests are N/A for a static section; covered by i18n completeness and no-hardcoded-copy tests.

## Notes for the next worker
Flaky file (live DB, passes alone): tests/unit/AS-034-roles-live.test.ts. Manual check: open / -> scroll below "Kako funkcioniše" -> see 5 cards in Serbian -> switch to EN, headings change.
