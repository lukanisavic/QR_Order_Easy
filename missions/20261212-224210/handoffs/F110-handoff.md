# Handoff: F110 — Pravi testovi za Sentry i objavu na Vercel (FU-4 + FU-5)

## Status
COMPLETE

## Assertions covered
AS-167: PASS — behavioural tests: server/edge/client config init with env DSN, register() under nodejs and edge, onRequestError identity, prod missing-DSN warning (once), environment field, global-error reset button.
AS-168: PASS — tests/smoke/deploy.test.ts (npm run test:smoke) ran against production: 200 + "QR Order Easy", unknown path 404, /api/version SHA == origin/main HEAD (4/4 passed). Unit test covers /api/version route.

## Files changed
src/lib/sentry.ts
src/app/global-error.tsx
src/app/api/version/route.ts
src/components/locale-switcher.tsx
package.json
vitest.smoke.config.mts
tests/smoke/deploy.test.ts
tests/unit/AS-167.test.ts
tests/unit/AS-167-global-error.test.tsx
tests/unit/AS-168-version.test.ts
tests/unit/AS-168-deploy.test.ts (deleted, moved to tests/smoke)

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 69 passed, coverage 98/96/95/98
`npm run build` (0 after removing route segment config `dynamic`, incompatible with cacheComponents)
`npx vercel env ls --token` (0) — NEXT_PUBLIC_SENTRY_DSN present on Production and Preview
Sentry envelope POST to DSN host (200, event id returned) — real test event, message "F110 verification test event (AS-167)", environment "verification"
`SMOKE=1 npm run test:smoke` (0) — 4 passed against https://qr-order-easy.vercel.app after push of 89e1101

## Decisions made
- Smoke test lives in tests/smoke with its own vitest config that loads .env via @next/env; skipped only when NEXT_PUBLIC_SITE_URL is absent and neither CI nor SMOKE=1 is set (then a missing URL fails).
- /api/version has no `dynamic` export (not allowed with cacheComponents); the SHA is baked at build time, which is exactly the deployed commit.
- Sentry warning uses a module-level once-flag; `environment` = VERCEL_ENV ?? NODE_ENV.
- Fixed pre-existing unhandled rejection in locale-switcher (try/catch around setLocale) that made `npm test` exit 1 even at base; AS-002 test passes unchanged.
- Unknown path expectation tightened to exactly 404.

## Out-of-scope work needed
- Smoke test is not wired into CI/GitHub Actions (would need secrets-free run with NEXT_PUBLIC_SITE_URL set and SMOKE=1, after deploy completes).
- Reception of the test event in the Sentry UI was not visually confirmed (envelope returned 200 only).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: modified locale-switcher.tsx (outside nominal scope) because the unhandled error made the mandatory test command fail.

## Notes for the next worker
The smoke SHA test needs the latest push to be deployed; it polls up to 120 s. The commit that adds the handoff/vitest.smoke fix may make production lag behind origin/main briefly.
