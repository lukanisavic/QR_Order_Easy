# Handoff: F127 — Next.js upozorenja pri prerenderu

## Status
COMPLETE

## Assertions covered
AS-169: PASS — typecheck, lint, build pass (tests/unit/AS-169.test.ts and direct runs)
AS-030: PASS — login page unit tests pass against the new content component

## Files changed
src/app/(auth)/prijava/page.tsx, content.tsx
src/app/(auth)/na-cekanju/page.tsx, content.tsx
src/app/iskljucen/page.tsx, content.tsx
src/app/panel|osoblje|admin/layout.tsx, layout-content.tsx
scripts/check-prerender-warnings.mjs
.github/workflows/ci.yml (new step after build)
tests/unit/AS-029, AS-030, AS-035, AS-037, AS-039, AS-162 (import paths only)

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 301 tests, coverage 96.7% lines
`npm run build` (0)
`node scripts/check-prerender-warnings.mjs` (0) — "No prerender warnings."

## Decisions made
- Each page/layout is now a sync wrapper with Suspense around the original async content (moved to content.tsx / layout-content.tsx). Unit tests import the content components, so behaviour assertions stay unchanged.
- Root-layout Suspense was tried and did not silence the warnings (per-segment validation), so it was reverted.
- No Date.now warnings reproduced in dev or build; after Suspense wrapping the dev log has zero route warnings.
- Wrapped redirects now stream, so /na-cekanju and /iskljucen answer 200 with a client redirect instead of 307 for anonymous curl; browsers still land on the same URL (e2e uses toHaveURL).
- No MCP used (no live service state touched).

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Check implemented as a CI step script (starts next dev, hits routes, greps log) in the verify job.

## Notes for the next worker
The check script only exercises anonymous requests; authenticated Date.now paths are not covered.
