# M1 — Scrutiny report (Temelj)

_Validator: scrutiny (adversarial, read-only). Date: 2026-12-13. HEAD: 695bafc (F007)._
_Features: F001, F002, F003, F004, F005, F006, F007, F106. Assertions: AS-169, AS-020, AS-165, AS-036, AS-162, AS-002, AS-167, AS-168._

## Verdict: FAIL (0 blockers, 5 major failures, 1 inconclusive)

Build, lint, typecheck and the test suite all pass. No assertion's behaviour is broken today. Most assertions still FAIL because the tests linked to them check config text or setup, or skip themselves. They would not catch a regression in the behaviour. There is also one real latent defect: an unescaped regex in the proxy matcher (AS-036).

## Per-assertion results

| AS | Result | Severity | Reason |
|---|---|---|---|
| AS-169 | FAIL | major | lint, typecheck and build all exit 0 (verified). But `tests/unit/AS-169.test.ts` never runs `next build`; it only checks that a `"build"` script exists. There is no CI or pre-push hook, and Next 16 build no longer runs ESLint, so lint and type regressions reach main unchecked. |
| AS-020 | FAIL | major | The page does render dark (`--background:#0b0b0f`) with orange `--primary:#f97316` through `:root, .theme-dark`. But `tests/unit/AS-020.test.tsx` regex-matches globals.css and layout.tsx source text and never checks computed colours. A body/page class override such as `bg-white` would pass. Also, the custom `dark` variant (`globals.css:5`) matches everything under `body.theme-dark`, so `.theme-guest` areas will get dark-mode shadcn styles (a latent guest-menu bug). |
| AS-165 | PASS | — | The vitest v8 threshold (lines 90) really gates `npm test`. The reviewer confirmed a non-zero exit when the threshold is raised above actual. Actual: 94.04% lines (79/84). Excluding `src/components/ui/**` matches the approved F003 spec. Caveat: the tests named AS-165 (`tests/unit/AS-165.test.tsx:50-60`) only regex the config. The real gate is the threshold. The denominator is only 84 lines. |
| AS-036 | FAIL | major | The redirect works for `/admin`, `/panel` and `/osoblje`, and the test runs the real `proxy` with a real `NextRequest`. But the matcher in `src/proxy.ts:9` writes `.*\.(?:svg\|png\|...)` with a single backslash in a normal JS string. That yields `.` (any char), so any path *ending in* `svg/png/jpg/jpeg/gif/webp/ico` skips the proxy entirely, e.g. `/admin/lokali/mexico` or `/osoblje/svg`. The matcher is untested. `session.ts` `setAll` also drops the `headers` argument (Cache-Control no-store) from @supabase/ssr 0.12. |
| AS-162 | INCONCLUSIVE | — | No panel routes exist yet. The default `sr` applies app-wide, but the AS-162-named test only checks the `defaultLocale` constant. Re-verify in M2/M3/M4/M6 when panels exist. |
| AS-002 | PASS | — | `src/i18n/request.ts` reads only the `NEXT_LOCALE` cookie and has a whitelist fallback to `sr`. No middleware reads Accept-Language. `test_AS_002_no_cookie_resolves_to_serbian_messages` runs the real request config and would fail if the default became `en`. Latent: the locale code is plain `sr`, which is Cyrillic in CLDR (see follow-up FU-6). |
| AS-167 | FAIL | major | The wiring is correct: `instrumentation.ts` has `register` per runtime and `onRequestError = Sentry.captureRequestError`; the client init uses `NEXT_PUBLIC_SENTRY_DSN`; `withSentryConfig` is applied; `global-error.tsx` calls `captureException`, which `AS-167-global-error.test.tsx` verifies. But the server tests (`tests/unit/AS-167.test.ts`) mock `init` without asserting it is called, and only check `typeof onRequestError === "function"`. `src/instrumentation-client.ts` has 0% coverage. A missing or blank DSN silently disables Sentry (`src/lib/sentry.ts:11`) with no warning. |
| AS-168 | FAIL | major | Live behaviour verified by the reviewer: https://qr-order-easy.vercel.app returns 200 with `<title>QR Order Easy`, and GitHub shows a Vercel `success` status on HEAD 695bafc. But `tests/unit/AS-168-deploy.test.ts` uses `describe.skipIf(!NEXT_PUBLIC_SITE_URL)`. Vitest does not load `.env`, so it **always skips** in `npm test` (2 skipped). Even when it runs it checks only "200 + `<html`" and never checks auto-redeploy (deployed SHA == HEAD). |

## Other findings (not tied to a single assertion)

- **minor**: `src/components/ui/sonner.tsx` uses `useTheme()` with no ThemeProvider, so toasts follow the OS theme (light toasts on dark pages).
- **minor**: `global-error.tsx` ignores the `reset` prop and has no retry button. There is no segment-level `error.tsx`.
- **minor**: ESLint was pinned to `^9.39.0` (9.39.5 is marked deprecated by npm). `eslint-config-next` peer requires `typescript <6.1.0`, so it will conflict on a TS 6.1 bump.
- **minor**: uncommitted `.gitignore` change adds `.env*`, which also matches `.env.example`, contradicting the header comment. `.vercel` and `coverage/` are listed twice.
- **minor**: `tests/e2e/smoke.spec.ts` is a `test.skip` placeholder and `test:e2e` uses `--pass-with-no-tests`, so the e2e suite can never fail. Playwright browsers are not installed.
- **minor**: `locale-switcher.tsx:27-28` ignores `{ok:false}` from `setLocale`.
- **minor**: `AS-167.test.ts` cleans up env and mocks at the end of each test instead of in `afterEach`, so leftovers leak on failure.
- **minor**: `/prijava` (future) must validate `next` as a same-origin relative path (`/` but not `//` or `/\`) to avoid an open redirect.

## Recommended follow-up features

**FU-1 (AS-036): Fix the proxy matcher and test it.**
- In `src/proxy.ts`, escape the dots in the matcher (`\\.` in the string literal, including `favicon\\.ico`).
- Copy the `headers` argument from `setAll` onto both the pass-through and the redirect response.
- Normalise the pathname before `isProtectedPath`: decode percent-encoding and collapse duplicate slashes.
- Add unit tests that compile `config.matcher` with `path-to-regexp` (or Next's `unstable_doesMiddlewareMatch` from `next/experimental/testing/server`) and assert that it matches:
  - `/admin/lokali/mexico`, `/osoblje/svg`, `/panel/x.png`, `/admin`, `/admin/`;
  - but not `/_next/static/a.js` or `/logo.png`.
- Add tests where `getClaims` throws or returns an error: the response must be 500 or a redirect, never a pass-through.
- Assert the anonymous redirect carries `Cache-Control: private, no-store`.

**FU-2 (AS-169): Behavioural build gate and CI.**
- Add a GitHub Actions workflow (`.github/workflows/ci.yml`) that runs on push and pull request to main: Node from `.nvmrc`, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Use dummy public env values so the build does not need secrets.
- Change `tests/unit/AS-169.test.ts` to also run `npm run build`, with `cwd` set to the repo root and stdout/stderr surfaced on failure, or document that CI is the gate.
- Remove the regex-based "strict" check, or replace it with parsing via `typescript`'s `readConfigFile`.

**FU-3 (AS-020): Rendered-colour test.**
- Add a Playwright e2e test (install chromium, `webServer` = `next start`) that opens `/` and asserts:
  - `getComputedStyle(document.body).backgroundColor` has luminance below 0.1;
  - the primary CTA button background has hue within orange (about 20-40°) and saturation above 0.6.
- The test must fail if `--primary` changes hue or if the body background becomes light.
- Separately, fix the Tailwind `dark` custom variant so it does not match descendants of `.theme-guest`, e.g. `&:where(.theme-dark, .theme-dark *):not(:where(.theme-guest, .theme-guest *))`.
- Pass `theme="dark"` to the Sonner `<Toaster>` (or add a forced-dark ThemeProvider for non-guest areas).

**FU-4 (AS-167): Behavioural Sentry tests and missing-DSN warning.**
- Extend `tests/unit/AS-167.test.ts` to:
  - assert that `register()` under `NEXT_RUNTIME=nodejs` imports the server config, and that `Sentry.init` is called with the env DSN;
  - assert the same for `edge`;
  - assert `onRequestError === Sentry.captureRequestError` (identity, not typeof).
- Add a test that imports `src/instrumentation-client.ts` with a mocked `@sentry/nextjs` and asserts `init` was called with `NEXT_PUBLIC_SENTRY_DSN`.
- In `src/lib/sentry.ts`, emit a single `console.warn` when `NODE_ENV==="production"` and the DSN is blank, and add `environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV`.
- Move env and mock cleanup to `afterEach`.
- Add a `reset` button to `global-error.tsx` with a test.
- The orchestrator should confirm `NEXT_PUBLIC_SENTRY_DSN` is set on Vercel Production and Preview, then trigger one real event to confirm it arrives.

**FU-5 (AS-168): A deploy check that actually runs and checks redeploy.**
- Move the deploy check out of `tests/unit` into `tests/smoke/deploy.test.ts`, with its own `npm run test:smoke` script that loads `.env` (`node --env-file=.env` or dotenv in setup).
- Fail instead of skipping when `CI` or `SMOKE=1` is set.
- Assert the body contains "QR Order Easy".
- Add the auto-redeploy check: expose the build SHA, e.g. a tiny `/api/version` route returning `process.env.VERCEL_GIT_COMMIT_SHA`. Then assert that, within a polling window, the production SHA equals `git rev-parse origin/main`.
- Use a timeout on fetch.

**FU-6 (AS-002/AS-162, latent): Latin-script locale for formatting.**
- Use `sr-Latn` for Intl formatting and for `<html lang>`, keeping the cookie and message key `sr` if desired, so that dates and months render in Latin, not Cyrillic, once panels format them.
- Add tests:
  - Accept-Language `en` with no cookie still resolves Serbian;
  - cookies `""` and `"../"` fall back to `sr`;
  - the root layout uses the real request config (no `getLocale` mock).

**FU-7 (hygiene, minor):**
- Fix `.gitignore`: use `.env*` with `!.env.example`, and remove the duplicate `.vercel` and `coverage/` entries.
- Handle `{ok:false}` in `locale-switcher`.
- Replace the e2e placeholder with a real smoke test once FU-3 installs Playwright browsers.
- Drop `--pass-with-no-tests` from `test:e2e`.

## Assertion coverage note for the orchestrator

- AS-162 stays open until the panels exist. Re-check it at the M2/M3/M4/M6 scrutiny.
- AS-020 and AS-168 can also be confirmed behaviourally by the UX validator.
- These scrutiny FAILs are about whether the tests would catch a regression. Except for the AS-036 matcher bug, the behaviour itself works today.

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


 Test Files  8 passed | 1 skipped (9)
      Tests  37 passed | 2 skipped (39)
   Start at  01:11:44
   Duration  40.15s (environment 38%, tests 36%, setup 13%, import 8%, transform 4%, worker 1%)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   93.61 |    93.54 |   94.44 |   94.04 |                   
 src               |   63.63 |    66.66 |     100 |      70 |                   
  ...ion-client.ts |       0 |        0 |     100 |       0 | 5-8               
 src/lib/supabase  |   95.12 |      100 |   89.47 |   94.28 |                   
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   94.11 |      100 |   83.33 |   92.85 | 13                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 93.61% ( 88/94 )
Branches     : 93.54% ( 29/31 )
Functions    : 94.44% ( 34/36 )
Lines        : 94.04% ( 79/84 )
================================================================================
EXIT 0
```

## Appendix D — `npm run build`

```

> qr-order-easy@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local, .env
✓ Running next.config.ts took 497ms
- Cache Components enabled
- Partial Prefetching enabled
- Experiments (use with caution):
  · clientTraceMetadata

  Creating an optimized production build ...
✓ Compiled successfully in 593ms
  Running next.config.js provided runAfterProductionCompile ...
✓ Completed runAfterProductionCompile in 20ms
  Running TypeScript ...
  Finished TypeScript in 4.6s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/6) ...
  Generating static pages using 7 workers (1/6) 
  Generating static pages using 7 workers (2/6) 
  Generating static pages using 7 workers (4/6) 
✓ Generating static pages using 7 workers (6/6) in 407ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ƒ /dev/sentry-test
└ ƒ /dev/tema


ƒ Proxy (Middleware)

ƒ  (Dynamic)  server-rendered on demand

EXIT 0
```
