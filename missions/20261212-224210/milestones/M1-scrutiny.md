# M1 — Scrutiny report (Temelj), second pass

_Validator: scrutiny (adversarial, read-only). Date: 2026-12-13. HEAD: f10a570 (after F107–F111)._
_Features: F001–F007, F106, F107, F108, F109, F110, F111. Assertions: AS-169, AS-020, AS-165, AS-036, AS-162, AS-002, AS-167, AS-168._

## First pass summary (HEAD 695bafc)

FAIL: 0 blockers, 5 major, 1 inconclusive. Behaviour worked, but most tests only checked config text or skipped themselves. One real defect: the unescaped dot in the proxy matcher (AS-036), which let any panel path ending in svg/png/jpg/etc. skip the proxy. Follow-ups FU-1..FU-7 became F107–F111.

## Verdict: PASS (0 blockers, 0 failed assertions, 2 major fragility notes, minors only)

Lint, typecheck, unit tests (69/69, 98.23% lines) and build all exit 0 locally. GitHub Actions CI on HEAD (`verify` + `e2e` jobs) is green; I checked this through the public GitHub API. Each assertion now has at least one test that runs the real code and would fail if the behaviour broke. Mutations checked by the reviewers: always-redirect or never-redirect, unescaped matcher dot, removing init, changing the DSN variable, light body background, non-orange primary, default locale changed to en.

## Per-assertion results

| AS | Result | Severity | Reason |
|---|---|---|---|
| AS-169 | PASS | — | `tests/unit/AS-169.test.ts` really runs `npm run typecheck`, `lint` and `build` through `execSync` and fails on non-zero exit. `.github/workflows/ci.yml` runs lint, typecheck, test and build on push and PR to main with dummy public env. The CI run on f10a570 is green (verified through the GitHub API). |
| AS-020 | PASS | — | `tests/e2e/AS-020.spec.ts` reads computed colours in Chromium: body luminance below 0.1, primary CTA hue 20–40° with saturation above 0.6. It passes locally (6/6) and in the CI `e2e` job. The dark variant now excludes `.theme-guest`, and the Toaster is forced dark. |
| AS-165 | PASS | — | The v8 threshold (lines/functions/branches 90) gates `npm test`, and `include: src/**` counts unimported files at 0%. Actual: 98.23% lines (111/113). Minor: `src/app/dev/**` is also excluded (beyond the approved `src/components/ui/**`); those pages 404 in production. |
| AS-036 | PASS | — | The matcher dots are escaped. The reviewer ran the real `config.matcher` through Next's `unstable_doesMiddlewareMatch` on about 35 URLs: `/panel/x.png` and `/osoblje/x.ICO` now hit the proxy; `/logo.png` and `/_next/static` are skipped. If `getClaims` throws or errors, the user is redirected. The redirect carries `Cache-Control: private, no-store`, and `next` is always a same-site panel path. M1 scope only: `/prijava` does not exist yet, so the redirect lands on a 404 until M2. |
| AS-162 | PASS (M1 scope only) | — | M1 owns only the app-wide Serbian default and message parity. Both hold: `resolveLocale` falls back to `sr`, and `messages/sr.json` and `messages/en.json` have identical key sets, enforced by `AS-002-i18n.test.tsx:128-134`. **The panel part of AS-162 is not verified.** No superadmin, owner or staff panels exist. It must be re-checked at M2/M3/M4/M6 scrutiny and by the UX validator. |
| AS-002 | PASS | — | `src/i18n/request.ts` reads only the `NEXT_LOCALE` cookie. Unknown or empty cookies fall back to `sr`. `<html lang>` and Intl formatting use `sr-Latn` (a test asserts Latin month names). A live check by the reviewer: no cookie, `Accept-Language: en-US` and cookie `../en` all render Serbian. The e2e test also asserts Serbian. |
| AS-167 | PASS | major (fragile) | Unit tests assert that `Sentry.init` is called with the DSN for nodejs, edge and client; that it is not called without a DSN; and that `onRequestError === Sentry.captureRequestError` by identity. `global-error` calls `captureException` and `reset`. A one-time warning fires when the DSN is missing in production. Fragile: every test mocks `@sentry/nextjs`. No test shows that a real error thrown by the deployed app arrives in Sentry. F110 only POSTed a hand-made envelope to the DSN host, which proves the DSN works, not the app's capture path. |
| AS-168 | PASS | major (fragile) | `npm run test:smoke` (`tests/smoke/deploy.test.ts`) passed 4/4 against production. It checks: home page 200 with "QR Order Easy", unknown path 404, and `/api/version` SHA == `origin/main` (retries up to 120 s). It fails instead of skipping under `CI`/`SMOKE=1`. Live `/api/version` = f10a570 = HEAD. Fragile: CI never runs `test:smoke` (and CI sets `NEXT_PUBLIC_SITE_URL=https://example.com`), so the redeploy check is manual only. |

## Other findings (minor unless noted)

- **major (AS-168):** the smoke test is not continuous. See FU-B.
- **major (AS-167):** there is no end-to-end Sentry delivery proof. See FU-A.
- `src/app/api/version/route.ts` is prerendered as static (`○ /api/version` in the build output; production shows `X-Vercel-Cache: PRERENDER`) because Cache Components are on. The `no-store` header does not make it dynamic. It still reports the correct SHA, because each deploy rebuilds. But it is a frozen build-time value, and `AS-168-version.test.ts` mirrors the implementation and would not catch this.
- `tests/unit/AS-036-proxy.test.ts:82`: `"/\admin"` in a JS string is `"/admin"`, so the backslash case is never tested. It should be `"/\\admin"` or `String.raw`.
- `session.ts:77`: removing `&& !failed` breaks no test. No test has `getClaims` return claims and an error together.
- `session.ts:50` / `env.ts`: missing Supabase env throws before the `try`, so the proxy returns 500 on every route (fail-closed, but not a redirect).
- `tests/unit/AS-036.test.ts:87-111`: the env/client tests are labelled AS-036 but test something else.
- `tests/unit/AS-020.test.tsx` and `AS-165.test.tsx` still include regex-on-source tests. These are redundant: the real gates are the e2e test and the coverage threshold.
- `tests/unit/AS-165-app.test.tsx:12` mocks `getLocale`, so the layout test proves nothing about locale.
- `playwright.config.ts`: `webServer` uses `npm run dev`, not the production build. CI runs only `desktop-chromium`, so `pixel-7` never runs in CI.
- CI builds twice: once inside `npm test` through AS-169, and once as a step. This is slow but correct.
- `src/components/locale-switcher.tsx:27-32` swallows `setLocale` errors: no user message and no Sentry capture.
- `/dev/sentry-test` in production returns HTTP 200 with the not-found body, not a real 404.
- `.gitignore`: `.env` is listed twice (line 3 and `.env*` at line 44). `.env.example` is correctly not ignored.
- `vitest.config.mts`: there is no `json-summary` reporter, so CI keeps no coverage artefact.

## Recommended follow-up features

None of these block M1. They should be scheduled before or with F091 (Završna provjera objave).

**FU-A (AS-167, major): Real Sentry delivery check.**
Add a production-safe way to prove that the deployed app's capture path reaches Sentry. One option is a guarded route that throws a tagged error, e.g. `/api/dev/sentry-probe`. It should be enabled only when a header matches a `SENTRY_PROBE_TOKEN` env value, and otherwise return 404. Then add a smoke test in `tests/smoke/` that:
- triggers it with a unique tag;
- polls the Sentry API (read-only `SENTRY_AUTH_TOKEN` from `.env`, never printed) until an event with that tag exists, with a timeout;
- fails otherwise.
Add a matching browser-side check: a Playwright test that throws a tagged client error on a guarded dev page and confirms the event the same way. Alternatively, the UX validator can confirm both events manually in the Sentry UI and record the event IDs in the milestone file.

**FU-B (AS-168, major): Run the deploy smoke check continuously.**
Add a GitHub Actions workflow (or a job in `ci.yml`) triggered by `deployment_status` (state `success`, environment Production), or a `push` to main followed by polling. It runs `npm run test:smoke` with `SMOKE=1` and `NEXT_PUBLIC_SITE_URL` set to the real production URL as a repository variable, not the dummy `example.com`. The SHA assertion must compare against `github.sha`, not a local `git fetch`.

**FU-C (minor): Make `/api/version` truly dynamic and test the right thing.**
Call `await connection()` (from `next/server`) in the route so it is not prerendered under Cache Components. Add a check that the build output marks the route `ƒ` (dynamic), or a smoke assertion that the `x-vercel-cache` header is not `PRERENDER`.

**FU-D (minor): Proxy test tightening.**
- Fix the backslash test string at `AS-036-proxy.test.ts:82`.
- Add a test where `getClaims` returns claims plus an error and must redirect.
- Add matcher cases `/admin.png` and `/paneli/x.png`.
- Move the env/client tests out of the AS-036 files.
- Decide whether missing Supabase env in the proxy should redirect to `/prijava` or stay a 500, and test whichever is chosen.

**FU-E (minor): Test hygiene.**
- Remove the regex-on-source tests in `AS-020.test.tsx` and `AS-165.test.tsx` (or relabel them as config sanity checks).
- Stop mocking `getLocale` in `AS-165-app.test.tsx`.
- Point Playwright `webServer` at `npm run build && npm run start` in CI, and run the `pixel-7` project there.
- Add a `json-summary` coverage reporter and upload it as a CI artefact.
- Remove the duplicate `.env` line in `.gitignore`.
- Report `setLocale` failures to the user (toast) and to Sentry.

## Assertion coverage note for the orchestrator

- **AS-162:** only the M1 part (Serbian default + message parity) is verified. The panel part stays OPEN until panels exist. Re-check it at the M2/M3/M4/M6 scrutiny and with the UX validator.
- **AS-036:** the redirect itself is verified. The target `/prijava` page arrives in M2, and the UX validator should then confirm the full redirect → login flow.

---

## Appendix A — `npm run lint`

```

> qr-order-easy@0.1.0 lint
> eslint .

EXIT 0
```

## Appendix B — `npm run typecheck`

```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```

## Appendix C — `npm test` (vitest run --coverage)

```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  10 passed (10)
      Tests  69 passed (69)
   Start at  01:32:45
   Duration  39.12s (environment 42%, tests 41%, setup 10%, import 5%, transform 1%, worker 1%)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   98.38 |    96.22 |   95.45 |   98.23 |                   
 src/components    |     100 |       75 |     100 |     100 |                   
  ...-switcher.tsx |     100 |       75 |     100 |     100 | 29                
 src/lib/supabase  |   96.66 |    95.23 |    90.9 |   96.22 |                   
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 98.38% ( 122/124 )
Branches     : 96.22% ( 51/53 )
Functions    : 95.45% ( 42/44 )
Lines        : 98.23% ( 111/113 )
================================================================================
EXIT 0
```

## Appendix D — `npm run build`

```

> qr-order-easy@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local, .env
✓ Running next.config.ts took 506ms
- Cache Components enabled
- Partial Prefetching enabled
- Experiments (use with caution):
  · clientTraceMetadata

  Creating an optimized production build ...
✓ Compiled successfully in 971ms
  Running next.config.js provided runAfterProductionCompile ...
✓ Completed runAfterProductionCompile in 25ms
  Running TypeScript ...
  Finished TypeScript in 7.4s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/7) ...
  Generating static pages using 7 workers (1/7) 
  Generating static pages using 7 workers (3/7) 
  Generating static pages using 7 workers (5/7) 
✓ Generating static pages using 7 workers (7/7) in 446ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ○ /api/version
├ ƒ /dev/sentry-test
└ ƒ /dev/tema


ƒ Proxy (Middleware)

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand

EXIT 0
```

## Appendix E — GitHub Actions on f10a570 (via public API)

```
workflow CI, event push, head_sha f10a5707e175459d17b38dc2ab56cad8cf30950c: conclusion success
  job verify: npm ci, lint, typecheck, npm test, build: all success
  job e2e: playwright install chromium, playwright test --project=desktop-chromium: success
```
