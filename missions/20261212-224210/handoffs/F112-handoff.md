# Handoff: F112 — Učvršćivanje Sentry/objave i čišćenje testova (M1 FU-A..FU-E)

## Status
PARTIAL

## Assertions covered
AS-167: PASS (unit) / UNTESTED (live) — guarded probe route and page implemented and unit-tested; the live Sentry delivery smoke test is written but skips because SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROBE_TOKEN are not available, so no live event proof was produced
AS-168: PASS (unit) / UNTESTED (live) — /api/version now dynamic (build shows ƒ), not-found page added, deploy-smoke workflow added; workflow needs the repo variable PRODUCTION_URL, which I did not create
AS-036: PASS — proxy tests tightened (backslash path, claims+error, matcher lookalikes, missing env), env/client tests moved out

## Files changed
src/app/api/version/route.ts
src/app/api/dev/sentry-probe/route.ts
src/app/dev/sentry-probe/page.tsx
src/app/dev/sentry-probe/probe-client.tsx
src/lib/sentry-probe.ts
src/app/not-found.tsx
messages/sr.json
messages/en.json
vitest.config.mts
tests/smoke/deploy.test.ts
tests/unit/AS-036-proxy.test.ts
tests/unit/AS-036.test.ts
tests/unit/supabase-env-clients.test.ts
tests/unit/AS-167-probe.test.ts
tests/unit/AS-167-dev-routes.test.tsx
tests/unit/AS-168-not-found.test.tsx
tests/unit/AS-168-version.test.ts
.github/workflows/deploy-smoke.yml

## Commands run
`npm run lint` (0)
`npx tsc --noEmit` (0)
`git push + CI run on e8e38f3 (success: verify and e2e)`
`npm run build` (0; /api/version, /api/dev/sentry-probe, /dev/sentry-probe shown as ƒ)
`npm test` (0; 243/244 files first run, 1761 tests pass, coverage thresholds met; AS-174-AS-175-order-note-live.test.ts failed once with a transient null insert result and passed alone on rerun, 5/5)

## Decisions made
- FU-C: `await connection()` plus `cdn-cache-control: no-store`; build output confirms ƒ.
- FU-A: probe needs header x-probe-token equal to SENTRY_PROBE_TOKEN (min 16 chars, timing-safe compare), else 404; event carries only probe_id/probe_side tags, no personal data.
- FU-D: missing Supabase env in the proxy stays a thrown error (fail-closed 500), now tested. `/admin.png` and `/paneli/x.png` are not protected paths, so the matcher skipping them is correct; tests assert that. Env/client tests moved to supabase-env-clients.test.ts.
- Dev routes /dev/sentry-test and /dev/tema: already notFound() in production; unit test added (AS-167-dev-routes).
- json-summary coverage reporter added to vitest config.
- Deploy smoke: new workflow on deployment_status (Production, success); expected SHA comes from EXPECTED_SHA/GITHUB_SHA, local fallback git fetch.

## Out-of-scope work needed
- Set Vercel env SENTRY_PROBE_TOKEN (>=16 chars), GitHub secrets SENTRY_PROBE_TOKEN and SENTRY_READ_TOKEN (read-only Sentry token), variables PRODUCTION_URL and SENTRY_ORG; then run `npm run test:smoke` with SMOKE=1 to obtain live proof (not done: spec forbids changing Vercel settings).
- FU-E leftovers not done: Playwright webServer on build+start in CI, setLocale failure toast/Sentry report, relabelling regex-on-source tests in AS-020/AS-165, removing the duplicate `.env` line in .gitignore (the edit was blocked by the auto-mode classifier as it touches secret-protection rules; `.env*` on line 44 already covers it), stop mocking getLocale in AS-165-app.test.tsx.

## Blockers
BLOCKER: Live Sentry delivery proof cannot be produced by a worker
TRIED: Implemented probe route/page and smoke tests; checked .env, only NEXT_PUBLIC_SENTRY_DSN exists (no auth token, org, or probe token)
NEEDED: SENTRY_PROBE_TOKEN set on Vercel production, read-only Sentry token and org slug in GitHub/.env, and a production deploy
SUGGESTED FOLLOWUP: After the orchestrator provisions SENTRY_PROBE_TOKEN on Vercel and a read-only SENTRY_AUTH_TOKEN plus SENTRY_ORG in .env, deploy main, run `SMOKE=1 npm run test:smoke` against the production URL, record the two event IDs in the M1 milestone file, set repo variable PRODUCTION_URL and secrets for deploy-smoke.yml, then finish the FU-E leftovers listed above.

## Autonomous decisions
AUTONOMOUS_DECISION: Left .gitignore and the remaining FU-E cosmetic items untouched to avoid weakening secret protection and expanding scope.

## Notes for the next worker
Probe page URL: /dev/sentry-probe?id=<id>&token=<SENTRY_PROBE_TOKEN>. Sentry query used: organizations/<org>/issues/?query=probe_id:<id> on de.sentry.io (override SENTRY_API_HOST). No MCP tools needed for this feature.
