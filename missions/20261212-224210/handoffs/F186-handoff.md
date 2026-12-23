# Handoff: F186 — Ostaci F112 FU-E

## Status
COMPLETE

## Assertions covered
AS-036: PASS — proxy/env tests untouched; full suite green (244 files, 1768 tests)
AS-168: PASS — unit tests untouched and green; CI e2e now runs against the production build (build + start), which strengthens the dynamic /api/version and not-found checks

## Files changed
playwright.config.ts
src/components/locale-switcher.tsx
tests/unit/AS-020.test.tsx
tests/unit/AS-162-panel-language.test.tsx
tests/unit/AS-165.test.tsx
tests/unit/AS-165-app.test.tsx
tests/unit/AS-174-AS-175-order-note-live.test.ts
missions/20261212-224210/handoffs/F186-handoff.md

## Commands run
`npx tsc --noEmit` (0)
`npx eslint src tests --quiet` (0)
`npx vitest run` on AS-020, AS-162, AS-165, AS-174, AS-001-AS-003, AS-002 files (0; 109 tests)
`npm test` (0; full suite with coverage, 244 files, 1768 tests, no flaky reruns needed)
`git push` and CI run 51448025345 on 1d2be43 (success: verify and e2e)
Supabase MCP execute_sql leftovers query (0)

## Decisions made
- Playwright webServer: when CI is set, command is `npm run build && npm run start` with timeout 600 s; locally stays `npm run dev`. The webServer env (NEXT_PUBLIC_INSTAGRAM_URL etc.) is inherited by the build so the baked values match what e2e expects. CI run 1 on 1d2be43: e2e 4m54s, verify 5m45s, run total 5m53s (earlier green runs on main: 6m38s to 9m03s), so not slower. Second consecutive green run is checked on the handoff commit (see Notes).
- setLocale failure: the toast already existed in LocaleSwitcher; added Sentry.captureException(e) in the catch (error only, no extra context or user data). Test asserts exactly one call with only the error, plus the toast.
- AS-020 / AS-165 regex-on-source tests renamed with `static_check` in test names and describe labels; none removed or weakened.
- AS-165-app: getLocale mock now derives locale from a simulated cookie via the real resolveLocale/toIntlLocale, instead of a hard-coded "sr-Latn"; added a test that the cookie "en" gives lang="en" and unknown value falls back to sr-Latn.
- AS-174-AS-175 live: every seed insert goes through retryNet and throws a descriptive error if `error` is set or data is null (no more opaque null dereference).
- Leftover check on live DB: no venue named test-f094* remains; the 24 other `test-%` venues all predate this run (latest 2026-12-23 11:33 UTC, other features), not touched.

## Out-of-scope work needed
- Duplicate `.env` line in .gitignore still not touched (`.env*` already covers it).
- F112 live Sentry delivery proof and deploy-smoke secrets/variables remain (see F112 handoff).
- Older `test-%` venues in the live DB (24) from earlier features could be cleaned by a dedicated cleanup feature.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Kept the CI build+start change because the first CI run was green and faster than previous runs.

## Notes for the next worker
No MCP needed beyond Supabase execute_sql for the leftover check. Line endings: many repo files are CRLF; multi-line string edits via scripts must normalise first.
