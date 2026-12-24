# Handoff: F196 — AS-167 smoke strog, probe token van URL-a, pravi 404, deploy-smoke (M9 FU-3, code part)

## Status
COMPLETE

## Assertions covered
AS-167: UNTESTED — storage of events inside Sentry is still not proved (no read token; user confirmation in the Sentry UI is pending, not done). The code part is done: live server probe returned flushed=true, live browser probe got HTTP 200 from Sentry ingest, unauthorised probe API and page return 404 in production.
AS-168: PASS — CI (verify + e2e) and the new push-triggered Deploy smoke run are green on ad72710; the smoke job waited until production /api/version equalled the pushed SHA.

## Files changed
src/proxy.ts
src/app/dev/sentry-probe/page.tsx
.github/workflows/deploy-smoke.yml
scripts/wait-for-deploy.mjs (new)
tests/smoke/deploy.test.ts
tests/smoke/sentry-delivery.test.ts (new)
tests/helpers/smoke-requirements.ts (new)
tests/unit/AS-167-probe-page.test.ts (new)
tests/unit/AS-168-deploy-smoke.test.ts (new)
README.md
.env.example
missions/20261212-224210/handoffs/F196-handoff.md

## Commands run
`npm test` (0) — 263 files, 1961 passed, 2 skipped; coverage statements 95.57, branches 92.87, functions 93.97, lines 96.49
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0); local `next start` on port 3111, unauthorised probe page 404, header+id 200; server stopped
`git push origin main` (0) — ad72710
GitHub REST API: CI run 51667542868 success (verify, e2e); Deploy smoke run 51667543026 success (smoke, sentry-config success; sentry-delivery skipped with a "NOT RUN" warning annotation)
`SMOKE=1 npm run test:smoke` against production (1, expected) — 10 passed, 2 failed as "NOT RUN: nedostaje SENTRY_AUTH_TOKEN, SENTRY_ORG"
sentry-delivery send tests against production (0) — 2 passed, 2 filtered out
Supabase MCP execute_sql: 1 venue (Caffe Bar Demo), 3 auth users, 0 contact messages

## Decisions made
- Real 404: decided in `proxy.ts` (rewrite to a non-existent path with status 404). `notFound()` inside the streamed page cannot change the status. The page keeps its own header check as a second layer.
- Probe page token now comes only from the `x-probe-token` header; `?token=` is rejected. Playwright adds the header to that one document request. Sentry 11 already filters header names containing "token" by default (checked in node_modules), so no extra `beforeSend` scrubbing.
- Smoke split: `deploy.test.ts` needs no secrets (includes the closed-probe checks). `sentry-delivery.test.ts` fails as "NOT RUN" under SMOKE=1/CI when a variable is missing, and is skipped otherwise.
- Workflow: push to main + manual trigger, `cancel-in-progress`, waits up to 15 min for the SHA. `sentry-delivery` is a separate job that is skipped with a warning while the secrets are absent, so deploys do not go red. No repository secrets or variables were added.
- No migration in this feature.

## Out-of-scope work needed
- `/dev/sentry-test` and `/dev/tema` answer HTTP 200 in production (they call `notFound()` while streaming). The same proxy rule would make them real 404s.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: AS-167 is reported UNTESTED, not PASS, until someone sees the events in Sentry.
AUTONOMOUS_DECISION: production URL is the workflow default; the `PRODUCTION_URL` variable only overrides it.

## Notes for the next worker
- For the user to confirm in the Sentry UI (project issues, search by tag `probe_id`):
  - server: event a2d6259c0d364dc582258264802f9d67, probe_id smoke-s-a0629703
  - browser: event 82d5f5eec929460590ff59898bb5fa31, probe_id smoke-b-8d16dd53
  - the older F091 ids (253d4116ee054823932231ae860c338c, b3c321d546b146789db42f11297087e3) remain valid to check too.
- The local verification also sent one server and one browser probe from `localhost:3111` to Sentry (environment "production"); those are test noise.
- To enable read-back in CI later: secrets `SENTRY_PROBE_TOKEN`, `SENTRY_READ_TOKEN` and variable `SENTRY_ORG`. The read-back query has never run against the real Sentry API.
- Opening the probe page by hand in a browser is no longer possible without a header tool.
