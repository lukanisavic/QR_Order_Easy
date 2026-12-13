# Handoff: F111 — M1 cleanup

## Status
COMPLETE

## Assertions covered
AS-165: PASS — app shell tests pass; layout test now expects lang="sr-Latn" (matches real getLocale output)

## Files changed
.gitignore
.github/workflows/ci.yml
tests/unit/AS-165-app.test.tsx
missions/20261212-224210/handoffs/F111-handoff.md

## Commands run
`npx vitest run` (0) 69 tests pass
`npm test` (0)
`CI=1 npx playwright test --project=desktop-chromium` (0) 3 passed
`git check-ignore -v .env .env.example .env.local` (.env and .env.local ignored, .env.example not)

## Decisions made
- .gitignore: collapsed to a single `.env*` + `!.env.example`, removed redundant .env variants and duplicate `.vercel`/`coverage/`.
- FU-7: e2e placeholder already replaced by real tests/e2e/AS-020.spec.ts (F109); `--pass-with-no-tests` is absent from package.json. Satisfied. Locale-switcher `{ok:false}` handling not checked/in scope here.
- CI: new `e2e` job, Chromium only (desktop-chromium project), `npx playwright install --with-deps chromium`, dummy public env, report uploaded on failure.

## Out-of-scope work needed
- Verify the locale-switcher handles `{ok:false}` (FU-7 item) if not already done.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: ran only the desktop-chromium project in CI (pixel-7 uses Chromium too but spec said Chromium only; kept it lean).

## Notes for the next worker
The e2e job has not run on GitHub yet; locally it passes with the dev server.
