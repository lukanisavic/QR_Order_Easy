# Handoff: F003 — Vitest, pokrivenost i Playwright

## Status
COMPLETE

## Assertions covered
AS-165: PASS — `npm test` runs vitest with v8 coverage, thresholds 90% (lines/functions/branches); current coverage 100%, threshold enforced (it failed at 16% before app shell tests were added).

## Files changed
vitest.config.mts
playwright.config.ts
tests/setup.ts
tests/e2e/smoke.spec.ts
tests/unit/AS-165.test.tsx
tests/unit/AS-165-app.test.tsx
package.json
package-lock.json
eslint.config.mjs
.gitignore
missions/20261212-224210/handoffs/F003-handoff.md

## Commands run
`npm i -D @vitest/coverage-v8@^5` (0)
`npm test` (0) — 14 tests pass, coverage 100% lines/functions/branches
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test --list` (0) — 2 projects (desktop-chromium, pixel-7), 1 placeholder test each

## Decisions made
- Coverage excludes src/components/ui/**, *.d.ts, *.config.*, and src/app/dev/** (dev theme preview page) as per spec plus dev page.
- Default test environment is jsdom with jest-dom matchers via tests/setup.ts.
- `npm test` now runs with --coverage so the threshold gates every run; `test:coverage` alias added.
- E2E test is `test.skip` placeholder (spec: one empty e2e test); retries 1 only when CI is set.
- Manual verification: (1) `npm test` -> see coverage table; (2) lower a test to drop coverage -> threshold error; (3) `npx playwright test --list` shows both device projects.
- Side effects: no app code changed; no DB/MCP touched.

## Out-of-scope work needed
Playwright browsers not installed (`npx playwright install chromium`) — needed when first real e2e is added.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: excluded src/app/dev/** from coverage as it is a throwaway preview page.

## Notes for the next worker
New code in src/ must keep 90% coverage or `npm test` fails; add tests alongside features.
