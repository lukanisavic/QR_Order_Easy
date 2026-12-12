# Handoff: F001 — Kostur Next.js projekta

## Status
COMPLETE

## Assertions covered
AS-169: PASS — build, lint and typecheck all exit 0; tests/unit/AS-169.test.ts runs typecheck+lint (3 tests pass); GET / returns 200 with "QR Order Easy — uskoro".

## Files changed
package.json, package-lock.json, .nvmrc, .gitignore, AGENTS.md, eslint.config.mjs, next.config.ts, tsconfig.json, vitest.config.mts, playwright.config.ts, src/app/{layout,page,globals.css,favicon.ico}, tests/unit/AS-169.test.ts, tests/e2e/ (empty dir)

## Commands run
`npx create-next-app@latest` in scratchpad temp dir (0), files copied to repo root
`npm install -D @types/node@^24 vitest@^5.1.2 @playwright/test@^1.66.0` (0)
`npm run lint` (0) — eslint ., no output
`npm run typecheck` (0) — tsc --noEmit, no output
`npm run build` (0) — compiled, routes / and /_not-found static
`npm test` (0) — 1 file, 3 tests passed
`npm run start` + curl localhost:3000 -> 200, body contains "QR Order Easy — uskoro"

## Decisions made
- create-next-app generated TypeScript ^5 and pinned versions; set typescript ~6.0.3, caret on others per spec.
- Bumped @types/node to ^24: vitest 5.1.2 peer requires ^22 or >=24 (avoids --legacy-peer-deps); matches engines >=24.
- Replaced generated `LayoutProps<"/">` with explicit children type so `tsc --noEmit` works on a clean checkout (that global type only exists after next typegen).
- html lang set to "sr"; removed sample SVGs from public/.
- `test:e2e` uses --pass-with-no-tests; `test` is `vitest run --passWithNoTests` (F003 replaces).
- Kept generated AGENTS.md (Next.js agent guidance); CLAUDE.md and README.md untouched.
- generated package `@tailwindcss/turbopack` kept as emitted by create-next-app; tech-decisions mention @tailwindcss/postcss, may need swap if Tailwind issues arise.

## Out-of-scope work needed
- F003: replace test script with `vitest run --coverage`, add coverage-v8 and testing-library.
- Tailwind package check (turbopack vs postcss plugin) when styling work starts.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: @types/node ^24 instead of ^20 to resolve vitest peer conflict without legacy flags.

## Notes for the next worker
No MCP used. `.env` untouched and not in git status. Do not run `taskkill node` broadly.
