# M9 scrutiny: Završno (demo, testovi, brzina, objava)

- Date: 2026-12-24. HEAD reviewed: 5793bd8.
- Method: 24 parallel read-only reviewers, one per M9 feature (F086-F091, F112, F124, F126, F132, F133, F139, F155, F168, F178, F186-F194). Each got only the assertion text and the touched files, with no handoffs.
- The validator re-checked these claims independently:
  - the cleanup-script rules (scripts/test-data-rules.mjs, scripts/cleanup-stale-test-data.mjs)
  - src/lib/auth/logout.ts
  - the AS-048 guest-reopen e2e
  - the price source
- Live production checks (read-only, no credentials):
  - `/api/version` returns sha 5793bd8, which equals `git rev-parse HEAD`.
  - The landing page shows "20 € mjesečno".
  - `/api/dev/sentry-probe` without a token returns 404.
  - `/panel` while logged out returns 307 to `/prijava?next=%2Fpanel`.
- GitHub Actions CI on HEAD 5793bd8 (run 51652302446): completed, success.
- Locally: `npm run lint` exit 0, `npm run typecheck` exit 0, and `npm test` (full vitest with coverage; output at the bottom).
- E2E was not run locally (it uses the live DB). CI runs it.
- No code, tests or contract were modified.

## Overall verdict: PASS with follow-ups (no blocker)

- 1 assertion is INCONCLUSIVE: AS-167, because Sentry-side storage of the events has not been proved.
- 4 issues are major, and none of them is an assertion failure:
  - the cleanup script can delete real venues
  - deploy-smoke.yml is dead and circular
  - the AS-164 demo re-seed is fragile
  - AS-119 is measured with a lighter throttle than Lighthouse and only manually

## Assertions

| AS | Verdict | Severity | Reason |
|---|---|---|---|
| AS-013 | PASS | minor | Fails closed if the throttle errors (the user sees "not sent"). The confirmation appears only after the insert. The parallel test in AS-013-AS-014-contact-logic only re-states its JS mock. Real atomicity is proved by the live AS-032 test. |
| AS-015 | PASS | minor | The email goes out after the insert and never changes the result. Failures go to Sentry, except skipped_test_data. Unchanged by F193. |
| AS-020 | PASS | minor | Untouched. F188 is tagged AS-020 by mistake (it is CI install). Real coverage: AS-020.test.tsx, AS-020.spec.ts, AS-022-AS-020 spec. |
| AS-024 | PASS | - | The form, schema and action take exactly username, email, password and venueName. |
| AS-032 | PASS | minor | Same `invalidCredentials` either way. Remaining issues: (a) a throttle side channel confirms a username-email pair, because an existing username is counted under its email and an unknown one under the raw identifier (prijava/actions.ts:32). (b) client-ip.ts prefers the first XFF entry over x-real-ip, the opposite of its comment, so the IP is spoofable off Vercel. (c) Login fails open when the throttle store errors. |
| AS-035 | PASS | minor | The e2e AS-034.spec.ts:52 and the unit layouts tests cover it. `logout()` ignores the `signOut()` error (src/lib/auth/logout.ts:8). A failed global sign-out redirects to /prijava while the cookies stay valid. |
| AS-036 | PASS | minor | Prefix guard with normalisation. Fails closed on error (verified live: 307). Tests use hand-picked paths. No walker checks that every new top-level authenticated area is in PROTECTED_PREFIXES. `nalog` is missing from the proxy matcher's image carve-out (src/proxy.ts:13). |
| AS-037 | PASS | minor | Pages, layout and every admin action check superadmin on the server. The e2e does not visit /admin/lokali/[id]/meni or /admin/poruke, and never calls an admin action as owner. |
| AS-038 | PASS | - | Pages, every owner action (role==="owner") and RLS all block staff. |
| AS-040 | PASS | minor | Sessions are deleted, and the RESTRICTIVE `session_alive` policy covers all 11 public tables and storage.objects. /nalog is not in LIVE_SESSION_PREFIXES (RLS still blocks data). The password policy allows 8 spaces. |
| AS-041 | PASS | minor | All rows are read in batches of 1000, then paged 24 per page with working navigation. The listing would silently truncate if PostgREST max_rows were ever set below 1000. |
| AS-043 | PASS | minor | The F088 e2e approves through the UI. The check that the owner reaches /panel only looks at the URL and would pass on an error page. |
| AS-044 | PASS | - | End of the Podgorica day, today+30, server-side. Correct across DST. |
| AS-046 | PASS | minor | Disable updates the status only. There is no delete path for venues. The "venue-delete guard" test is a regex tripwire on `from("venues").delete(` only. |
| AS-047 | PASS | minor | Enforced on the server (`venue_disabled` in submit_order). The idempotency lookup runs before the status check, so a replayed key after a disable returns ok:true with the old order (no new order). No `FOR SHARE` lock on venue/table: a theoretical race. |
| AS-048 | PASS | minor | The token is immutable (trigger). The guest-route-reopen e2e shows guest-disabled, then guest-menu after "Uključi". AS-048.spec.ts itself never opens /m. |
| AS-049 | PASS | minor | Product question: a lapsed `paid_until` never flips anything (no cron, no lazy check), so access continues until a manual disable. Re-enabling after the paid period lapsed leaves a stale `paid_until` on a trial card. |
| AS-053 | PASS | minor | Today..today+7, inclusive, by Podgorica day. Unit tests lack day-7/day-8/ended-today cases. |
| AS-056 | PASS | - | Search runs in JS over fetched rows, so there is no ILIKE or `.or()` injection surface. Ignores case and diacritics. |
| AS-057 | PASS | minor | The live cross-venue RLS test exists (AS-057-orders-schema). The ci-rls-mutation.sh script never weakens the `orders_select` venue scope, so read isolation is not mutation-tested. Its host guard can be bypassed with libpq `?host=`/`?hostaddr=` query parameters. |
| AS-060 | PASS | minor | Anon has no table grants. The RPC needs table token + device token (UUIDv4). Proved only by live tests, which skip without env. |
| AS-067 | PASS | minor | Magic bytes and ≤5 MB checked on the server, bucket limits as a second layer, superadmin path authorised, the new file deleted when the DB update fails. Exactly 5 MB is tested only in validateImageMeta. Owner storage `update` permission allows an overwrite after validation. |
| AS-068 | PASS | - | Fixed list of 16 keys plus a DB CHECK. storedImageUrl passes only `/galerija/[a-z-]+.webp`. |
| AS-070 | PASS | - | F155 only added an ordering tie-break. No regression. |
| AS-088 | PASS | minor | The PNG is decoded with jsQR back to tableUrl in a unit test. The download-click test does not decode the clicked href. |
| AS-092 | PASS | minor | Enforced on the server (`table_inactive`). Live RPC test and the F088 e2e. |
| AS-098 | PASS | minor | The colour is hex-only in the DB, so no CSS injection. The logo `<img onError>` can miss an error that fires before hydration, leaving a broken-image icon. |
| AS-111 | PASS | minor | 3 s polling plus a refetch when the tab becomes visible, with a stale hint on error. Polls have no timeout and no in-flight guard, so a hung server action freezes the status with no stale hint. |
| AS-113 | PASS | - | Exact device token + venue, 4 h window, at most 50 orders. SECURITY DEFINER with search_path ''. |
| AS-116 | PASS | - | The proxy strips a client-sent x-guest-route header and sets it only for /m. Locale forced to sr. No hard-coded English found. |
| AS-119 | PASS | major | Measured on a production build: cold LCP about 1.35 s, max of 4 samples asserted < 3000 ms, real images. Fragile in two ways: (a) the throttle is raw CDP 150 ms / 1.6 Mbit, about 400 ms per round trip lighter than Lighthouse slow-4G (562.5 ms request latency), so real LCP could be around 2.6-3 s; (b) the perf test never runs in CI, so a regression would go unnoticed. |
| AS-122 | PASS | minor | Realtime path plus refetch on every SUBSCRIBED. The e2e asserts < 2 s with no reload. The subscription bootstrap (staff-orders-provider.tsx:291-358) has no try/catch: a rejected getSession/setAuth is an unhandled rejection with no Sentry report and no retry, so latency degrades to the 30 s poll. |
| AS-127 | PASS | - | Settings clamped and parsed safely. The e2e survives a reload. |
| AS-128 | PASS | - | Off/silent/muted states. Autoplay rejection keeps the "off" state and goes to Sentry. |
| AS-133 | PASS | minor | Table name, amber border and badge. The e2e covers only pay_card and checks no sound. Waiter call and cash are covered by unit tests only. The request sound picks the oldest unplayed request's kind. |
| AS-144 | PASS | minor | citext unique on profiles (owners and staff share it), plus a 23505 fallback. Hosted "allow new users to sign up" is ON, so the live AS-144 test calls ctx.skip on hosted. The orphan cleanup limits the damage. |
| AS-150 | PASS | - | Top 10 by quantity, tie-break by name, deterministic 1000-row paging. |
| AS-153 | PASS | - | 12 weeks/months from the daily tables. An invalid period raises 22023 and shows the error alert. |
| AS-156 | PASS | minor | Path, magic bytes and 5 MB checked on the server. The logo cleanup (src/lib/venue/settings.ts:118-135) does not re-read `logo_url`, so overlapping confirms can delete the logo in use. List errors are swallowed. |
| AS-161 | PASS | minor | Proved by the dedicated tests (AS-161-change-password*, e2e AS-161.spec.ts: the new password works, the old one fails, the other session is revoked). F124, F187 and F189 are tagged AS-161 but contribute nothing to it (wrong mapping). |
| AS-164 | PASS | major | The demo venue exists live (7 categories with images, 25 products, 6 tables, owner and staff confirmed). Fragile: (a) re-seed after a venue delete fails forever, because the auth users survive the profile cascade and createUser hits email_exists (demo-venue.ts:164-189); (b) re-inserting with `position: ci+1` can hit `unique(venue_id, position)`; (c) the live test skips (`ctx.skip`) when the demo profile is missing, so the venue's disappearance is never reported; (d) `paid_until` = +365 days is never extended. |
| AS-165 | PASS | minor | Thresholds of 90 on all four metrics are enforced, and CI runs `npm test`. The `src/app/m/**` exclusion also hides `src/app/m/[token]/actions.ts` (97 lines of tested guest actions) from the gate. See the coverage output below. |
| AS-166 | PASS | minor | Real UI for guest and staff, with each status seen by the guest without a reload. Required on both projects via check-e2e-projects.mjs. Cleanup ignores errors, and a throw in `staffCtx.close()` skips `fx.cleanup()`. |
| AS-167 | INCONCLUSIVE | major | The wiring is correct (client, server, edge, onRequestError, beforeSend). The probe is token-gated with a 404 (verified live). But the evidence is only `flushed=true` and an ingest HTTP 200. Nobody has confirmed the events exist in Sentry: the read-back smoke tests skip silently even in strict mode (tests/smoke/deploy.test.ts:78), and the user check in the Sentry UI is pending. The browser probe puts the token in `?token=`, so it lands in Sentry request.url, Vercel logs and browser history. |
| AS-168 | PASS | minor | Verified live: production /api/version = HEAD 5793bd8, and the price change shows "20 €". `.github/workflows/deploy-smoke.yml` is not working: PRODUCTION_URL and the secrets are not set (it would exit 1 on every deploy), no deployment_status event has ever fired, and its SHA check compares the deployment's SHA with itself and never with main. |
| AS-169 | PASS | - | Local lint exit 0 and typecheck exit 0. CI on HEAD (lint, typecheck, test, build) success. |
| AS-182 | PASS | minor | The DB trigger `tables_before_delete` (SECURITY DEFINER) is free of races through the FK row lock. The app maps any P0001 to "has active orders", but P0001 is the generic plpgsql RAISE code. Superadmin and service role bypass the guard. |
| AS-190 | PASS | - | No amount column is selected or rendered. The e2e covers card and cash, with no € and no AMOUNT_RE match. |

## Cross-cutting findings that do not map to one assertion

1. **Major, data safety:** `scripts/cleanup-stale-test-data.mjs --delete` runs against the live project in tagless mode.
   - Verified by reading scripts/test-data-rules.mjs:28-37. Without a tag, `hasSuffix` always returns true, so `isTestVenue` selects any venue whose name matches `/^test/i` or `/^F0\d\d [A-Z] [a-z0-9]+$/`, whoever owns it.
   - "Testo Pizza", "Test Bar", "Testament" and "TESTO pizzeria" owned by real users would all have their orders, products, tables, categories and the venue deleted.
   - There is no host or project guard, no maximum count, and no transaction. The only safeguards are the `--delete` flag and the "Caffe Bar Demo" name.
   - The file's header comment ("a real venue is NEVER selected") is false in this mode.
2. **Minor, close to major:** `auth_throttle_purge_test()` (migration 20261231280000) deletes every `private.auth_attempts` row whose key matches `^test[-.]`, across all scopes and ages.
   - It runs from the Playwright global teardown and the live AS-032 test, which use `.env`, that is, production.
   - Anyone using a `test-...` or `test....` identifier (for example `test.ana@gmail.com`) gets their throttle and per-IP counters reset whenever a developer runs the tests.
3. **Minor:** `scripts/ci-playwright-install.test.mjs` never runs in CI (vitest only includes tests/unit).
   - The worst-case retry time (about 22:25) is slightly over the step limit `timeout-minutes: 22`.
4. **Info for the user (not a code defect):**
   - Owner registration creates accounts with admin `createUser({ email_confirm: true })` and never sends a confirmation email.
   - Hosted Supabase public signup is still enabled.
   - The registration flow does not use Supabase plus Resend SMTP at all, so email confirmation on signup needs a deliberate new feature (new assertion ID).
5. **Info:** the subscription price is not hard-coded.
   - It comes from `NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR` (local `.env` = "20"), and production serves "20 € mjesečno".
   - tests/unit/AS-010-pricing.test.tsx uses 15 as its default stub value and also asserts 20 → "20 € mjesečno". This is test data only.

## Recommended follow-up features

**FU-1 (major): make the cleanup script safe (data safety).**
- Change `scripts/cleanup-stale-test-data.mjs` and `scripts/test-data-rules.mjs` so that `--delete` refuses to run unless one of these is supplied:
  - a `TEST_RUN_TAG`, or
  - an explicit list of venue ids.
- In tagless mode, select venues only by test-owner email (`test-…@example.invalid`, `fNNN-…@example.invalid`). Drop the bare `/^test/i` and `F0NN X` name rules.
- Add three guards:
  - a project-ref allowlist or confirmation prompt
  - a maximum delete count
  - delete the venue in one RPC/transaction, so a partial failure does not leave an emptied venue
- Fail loudly on `profiles` and `contact_messages` read errors.
- Add negative unit tests: "Testo Pizza", "Test Bar", "Testament" and "F011 A kafana" owned by a real email must not be selected in tagless mode.

**FU-2 (minor/major): narrow the throttle purge.**
- Replace `auth_throttle_purge_test()` with a new migration that deletes only `key ~ '^test[-.][^@]*@example\.invalid$'` (optionally scoped and `created_at > now() - interval '1 day'`).
- Make `tests/helpers/e2e-global-teardown.ts` and the live AS-032 test delete only their own rows (`auth_throttle_clear`), or require an explicit opt-in env (`E2E_ALLOW_LIVE_PURGE=1`) before purging a non-local project.
- Add a unit test that a real-looking `test.ana@gmail.com` key survives.

**FU-3 (major): get AS-167 evidence and make the deploy smoke real.**
- Collect Sentry-side evidence for AS-167:
  - either the user confirms event ids 253d4116ee054823932231ae860c338c (server) and b3c321d546b146789db42f11297087e3 (browser) in the Sentry UI,
  - or a read-only `SENTRY_AUTH_TOKEN`/`SENTRY_ORG` is supplied so the read-back smoke tests run.
- Make the AS-167 smoke block fail, not skip, under `SMOKE=1`/`CI`.
- Move the browser probe token out of the query string (a fragment or POST), or strip it from `event.request.url` in `beforeSend`.
- Make the unauthorised probe page return a real 404 (today it streams 200 with not-found content).
- Fix `deploy-smoke.yml`:
  - gate on `github.event.deployment.ref == 'main'` and compare against `git ls-remote origin refs/heads/main`;
  - either set PRODUCTION_URL and the secrets, or replace the `deployment_status` trigger (it never fires) with a push-triggered job that polls `/api/version` until it equals `github.sha`.

**FU-4 (major): harden the demo seed.**
- In `src/lib/demo/demo-venue.ts`, look up an existing auth user by email before `createUser`: reuse it, or remove it if it has no profile.
- Choose positions after the venue's current maximum instead of `ci+1`.
- Check that an existing `demo.konobar` profile belongs to the demo venue.
- Extend `paid_until` on every re-seed.
- Collect undo errors into the failure message.
- Make the fake DB enforce `unique(venue_id, position)` and duplicate auth emails.
- In `AS-164-demo-venue-live.test.ts`, fail instead of skip when env is present but the demo profile is missing, use `>=` counts, and add `signInWithPassword` checks for both demo accounts.

**FU-5 (major): a stricter, repeatable LCP check (AS-119).**
- Change `tests/perf/guest-menu-lcp.spec.ts` to Lighthouse DevTools-equivalent throttling:
  - latency 562.5 ms
  - download 1.6 Mbit × 0.9
  - upload 750 kbit × 0.9
- Clear `.next/cache/images` before the cold sample, and include at least one Supabase Storage category image.
- Have the perf config build first, or check the build id.
- Add a nightly/optional CI job (`npm run build && npm run test:perf`), or a one-off `lighthouse --preset=mobile` run against the production URL with the LCP recorded in evidence.

**FU-6 (minor): auth and session edge cases.**
- `logout()`: check the `signOut()` error and fall back to `signOut({ scope: "local" })`; add a test.
- `client-ip.ts`: make the header order match its comment (x-real-ip before XFF), or trust only `x-vercel-forwarded-for`; update the test name.
- Key the login throttle on the raw normalised identifier to close the username-email side channel, and reuse the resolved email in `login()`.
- Add `/nalog` to `LIVE_SESSION_PREFIXES` and to the proxy matcher's image carve-out.
- Add a unit walker that checks every `src/app` folder using `requireRole`/`PageGuard` is under `PROTECTED_PREFIXES`.
- `ci-rls-mutation.sh`:
  - reject a `DB_URL` with `host`/`hostaddr`/`service` query parameters and add those cases to the guard test;
  - add an `orders_select` venue-scope mutation that must kill the AS-057/AS-060 cross-venue read tests;
  - rename the guard test away from the AS-161 prefix.

**FU-7 (minor): guest and staff robustness.**
- `staff-orders-provider.tsx`:
  - wrap the subscription bootstrap in try/catch with a Sentry report and a retry with backoff;
  - add `alive` guards to the onState/onConnected/onDelete callbacks;
  - choose the request sound kind by the newest created_at.
- `my-orders.tsx`: add a poll timeout and an in-flight guard.
- `logo-image.tsx`: detect `img.complete && naturalWidth===0` on mount.
- `submit_order`: move the `table_inactive`/`venue_disabled` checks before the idempotency lookup (or document the replay), and add a live replay-after-disable test.
- Give the active-orders delete trigger a dedicated SQLSTATE instead of the generic P0001.
- Venue settings: re-read `logo_url` before the logo cleanup deletes anything, and report list errors to Sentry.
- `vitest.config.mts`: narrow the `src/app/m/**` exclusion to `layout.tsx` and `page.tsx` only, so `actions.ts` counts toward the 90% gate.

**FU-8 (product decisions to record, no code until confirmed).**
- (a) Confirm that a lapsed paid plan keeps access until a superadmin disables it manually.
- (b) Confirm that each superadmin re-enable grants a fresh 30-day trial.
- (c) Decide whether to turn off "Allow new users to sign up" on the hosted Supabase project, so the AS-144 live test runs instead of skipping.
- (d) Email confirmation at owner registration is not implemented. Per the user's earlier "keep as agreed", this stays out of scope unless a new assertion is added.

## Raw output

- Local `npm test` result: 260/260 files, 1933 passed and 1 skipped (1934), 1727 s.
  - Coverage: statements 95.56, branches 92.86, functions 93.97, lines 96.49. The 90 thresholds pass.
  - The single skip is consistent with the AS-144 hosted-signup `ctx.skip`; not individually confirmed.
  - `report-stale-test-data.mjs 0` showed 0 venues, 0 users and 0 contact messages both before and after the run.

### npm run lint
```

> qr-order-easy@0.1.0 lint
> eslint .

EXIT 0
```
### npm run typecheck
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```
### npm test (vitest run --coverage)
The jsdom line "Not implemented: Window's scrollTo() method" repeated many times and has been removed. Everything else is verbatim.
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  260 passed (260)
      Tests  1933 passed | 1 skipped (1934)
   Start at  20:25:53
   Duration  1727.02s (tests 44%, environment 32%, setup 11%, import 11%, worker 1%)

Environment  jsdom was created 260 times · 508.69s total, 32% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.56 |    92.86 |   93.97 |   96.49 |                   
 src/app           |   88.23 |      100 |   85.71 |   88.23 |                   
  not-found.tsx    |      50 |      100 |      50 |      50 | 5-6               
 ...th)/na-cekanju |   94.11 |      100 |   66.66 |    92.3 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.23 |       90 |      80 |   97.14 |                   
  actions.ts       |   96.42 |    85.71 |   83.33 |     100 | 25                
  content.tsx      |     100 |     87.5 |     100 |     100 | 11                
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 src/app/admin     |   88.88 |      100 |      75 |   88.88 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...in/lokali/[id] |   82.35 |       80 |      75 |   81.81 |                   
  actions.ts       |   93.33 |      100 |     100 |    93.1 | 54-55             
  page.tsx         |       0 |        0 |       0 |       0 | 10-24             
 ...i/[id]/lozinka |   79.71 |    71.42 |   78.57 |   81.96 |                   
  actions.ts       |     100 |     87.5 |     100 |     100 | 20                
  loading.tsx      |       0 |      100 |       0 |       0 | 4                 
  page.tsx         |       0 |        0 |       0 |       0 | 9-30              
  ...word-form.tsx |     100 |    94.73 |     100 |     100 | 49                
 ...kali/[id]/meni |    62.9 |       46 |   71.73 |      65 |                   
  actions.ts       |   61.85 |    40.47 |    72.5 |    64.1 | ...42-143,157-160 
  image-actions.ts |      75 |       75 |     100 |   78.94 | 27-28,39-40       
  page.tsx         |       0 |      100 |       0 |       0 | 7-20              
 ...in/lokali/novi |   86.66 |    81.81 |   77.77 |   89.28 |                   
  actions.ts       |     100 |       60 |     100 |     100 | 14-17             
  ...enue-form.tsx |   91.66 |     91.3 |     100 |     100 | 28,58             
  page.tsx         |       0 |      100 |       0 |       0 | 7-16              
 ...p/admin/poruke |   81.81 |       80 |   71.42 |      80 |                   
  page.tsx         |       0 |        0 |       0 |       0 | 11-17             
 src/app/iskljucen |      70 |      100 |   33.33 |   66.66 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/nalog     |    92.5 |      100 |   83.33 |   91.89 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/odbijen   |   66.66 |      100 |   33.33 |    62.5 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/osoblje   |   98.41 |      100 |      95 |   98.24 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...oblje/istorija |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 7                 
 ...blje/proizvodi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...soblje/stolovi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 src/app/panel     |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...nel/kategorije |   86.36 |    68.51 |   96.15 |   87.83 |                   
  actions.ts       |   82.81 |     61.9 |   95.23 |   84.61 | 33-39,95-99       
  image-action.ts  |   95.65 |    91.66 |     100 |   95.23 | 32                
 ...el/podesavanja |   84.61 |    58.33 |      90 |   93.33 |                   
  actions.ts       |   84.31 |    58.33 |   89.47 |   93.18 | 65-66,79          
 ...nel/porudzbine |       0 |      100 |       0 |       0 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 7-17              
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...zbine/istorija |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...bine/proizvodi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...dzbine/stolovi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...anel/proizvodi |     100 |    92.85 |     100 |     100 |                   
  actions.ts       |     100 |    92.85 |     100 |     100 | 21                
 .../panel/stolovi |     100 |    93.75 |     100 |     100 |                   
  actions.ts       |     100 |    93.75 |     100 |     100 | 30                
 ...anel/zaposleni |     100 |     87.5 |     100 |     100 |                   
  actions.ts       |     100 |     87.5 |     100 |     100 | 15-16             
 src/components    |   93.33 |       75 |     100 |   92.85 |                   
  ...-switcher.tsx |   93.33 |       75 |     100 |   92.85 | 33                
 ...mponents/admin |   95.65 |    89.44 |   92.72 |    95.9 |                   
  ...ies-panel.tsx |   36.36 |        0 |   33.33 |      40 | 29-41             
  ...s-section.tsx |     100 |    81.81 |     100 |     100 | 41-42,73-77       
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 28                
  ...s-section.tsx |     100 |    87.17 |     100 |     100 | 44,53,110-118     
 ...mponents/guest |   97.99 |    90.06 |     100 |   98.13 |                   
  ...gory-grid.tsx |      96 |    81.25 |     100 |   95.71 | 117-119           
  my-orders.tsx    |     100 |    82.92 |     100 |     100 | ...-55,67,136-140 
  ...e-buttons.tsx |   98.14 |    95.65 |     100 |   98.88 | 43                
 ...nts/guest/cart |   94.39 |    91.93 |    92.1 |   94.38 |                   
  ...menu-cart.tsx |   94.39 |    91.93 |    92.1 |   94.38 | ...37,195,222-223 
 ...onents/landing |     100 |    86.66 |     100 |     100 |                   
  ...animation.tsx |     100 |     62.5 |     100 |     100 | 14-39             
 ...mponents/panel |   94.33 |    90.36 |   92.13 |   96.89 |                   
  ...s-manager.tsx |   91.19 |    85.32 |   94.28 |   95.17 | ...62,202,264,297 
  ...ies-panel.tsx |   72.72 |        0 |   83.33 |      80 | 31-32             
  ...s-section.tsx |     100 |       90 |     100 |     100 | 30                
  home-summary.tsx |   91.66 |      100 |      50 |    90.9 | 48                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   92.85 |       90 |   71.42 |     100 | 40                
  ...f-section.tsx |     100 |    83.33 |     100 |     100 | 26                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  staff-list.tsx   |   93.61 |    83.33 |   92.85 |   97.56 | 89                
  ...f-section.tsx |     100 |       80 |     100 |     100 | 23-26             
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
  ...ings-form.tsx |    91.3 |    89.55 |      85 |   93.65 | 77-79,85          
 ...mponents/staff |   97.25 |    94.22 |   98.61 |   98.68 |                   
  history-list.tsx |   97.91 |    97.43 |     100 |     100 | 39                
  ...r-actions.tsx |   92.22 |    82.92 |   93.33 |   93.67 | 50,80-81,98,157   
  ...ucts-list.tsx |    98.5 |    97.72 |     100 |     100 | 71                
  ...uest-card.tsx |   97.14 |    94.44 |     100 |     100 | 24                
  ...-provider.tsx |   97.61 |    93.04 |   98.41 |   99.49 | 104               
  staff-tables.tsx |    87.5 |      100 |     100 |   85.71 | 17                
  tables-grid.tsx  |     100 |    93.18 |     100 |     100 | 27-36,103         
  time-ago.tsx     |     100 |    88.88 |     100 |     100 | 20                
 src/lib           |     100 |    95.34 |     100 |     100 |                   
  sentry.ts        |     100 |    93.54 |     100 |     100 | 42,51             
 src/lib/admin     |     100 |    98.23 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.45 |     100 |     100 | 55                
  venues.ts        |     100 |    96.42 |     100 |     100 | 46                
 src/lib/auth      |   98.95 |    96.01 |     100 |   99.68 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  client-ip.ts     |      96 |       90 |     100 |     100 | 14,17             
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.95 |    91.66 |     100 |   97.61 | 58                
  staff.ts         |     100 |    98.78 |     100 |     100 | 84                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/demo      |   96.15 |    94.79 |   95.65 |     100 |                   
  demo-venue.ts    |   96.15 |    94.79 |   95.65 |     100 | ...67,169,203-207 
 src/lib/email     |     100 |    95.74 |     100 |     100 |                   
  contact.ts       |     100 |    92.59 |     100 |     100 | 31,44             
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |   98.41 |    94.58 |   98.64 |   98.99 |                   
  cart.ts          |     100 |    93.87 |     100 |     100 | 45,55,137         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order.ts         |   99.04 |    98.85 |     100 |   98.83 | 156               
  t.ts             |      50 |      100 |      50 |      50 | 20                
 src/lib/landing   |    98.5 |    96.96 |     100 |   98.18 |                   
  contact.ts       |   97.72 |    95.65 |     100 |   97.36 | 52                
 src/lib/menu      |   98.52 |    97.41 |     100 |     100 |                   
  ...gory-image.ts |   98.07 |    98.41 |     100 |     100 | 15                
  gallery.ts       |   92.85 |    85.71 |     100 |     100 | 32                
  ...e-compress.ts |     100 |    95.23 |     100 |     100 | 57                
  image-deps.ts    |   88.88 |    85.71 |     100 |     100 | 37-47             
  products.ts      |   98.86 |    96.66 |     100 |     100 | 61,96             
 src/lib/orders    |     100 |     90.9 |     100 |     100 |                   
  status.ts        |     100 |     90.9 |     100 |     100 | 44                
 src/lib/panel     |     100 |    95.23 |     100 |     100 |                   
  nav.ts           |     100 |    83.33 |     100 |     100 | 24                
 src/lib/qr        |   91.27 |     92.7 |    90.9 |   92.91 |                   
  logo.ts          |   78.72 |    93.87 |   66.66 |   75.67 | 25-34             
  pdf.ts           |   96.29 |    89.65 |     100 |     100 | 63,70             
  token.ts         |     100 |    93.75 |     100 |     100 | 19                
 src/lib/sound     |   98.44 |    93.97 |   95.83 |   99.09 |                   
  engine.ts        |   98.91 |    93.22 |   94.44 |   98.75 | 140               
  settings.ts      |      96 |    94.44 |     100 |     100 | 43                
 src/lib/staff     |   99.64 |    94.71 |     100 |     100 |                   
  history.ts       |     100 |    83.33 |     100 |     100 | 52                
  nav.ts           |     100 |    85.71 |     100 |     100 | 20                
  orders.ts        |     100 |    93.47 |     100 |     100 | 73,99             
  ...st-actions.ts |     100 |    91.66 |     100 |     100 | 38                
  requests.ts      |   97.29 |    88.88 |     100 |     100 | 26,99             
  tables.ts        |     100 |    88.88 |     100 |     100 | 49                
 src/lib/supabase  |   95.65 |    96.87 |   91.66 |      95 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 763               
  route-guard.ts   |     100 |     92.3 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   97.05 |      100 |    87.5 |   96.55 | 14                
 src/lib/venue     |     100 |    97.32 |     100 |     100 |                   
  logo-client.ts   |     100 |    96.29 |     100 |     100 | 25                
  settings.ts      |     100 |    97.64 |     100 |     100 | 124,146           
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.56% ( 5090/5326 )
Branches     : 92.86% ( 3515/3785 )
Functions    : 93.97% ( 1202/1279 )
Lines        : 96.49% ( 4316/4473 )
================================================================================
EXIT 0
```
### report-stale-test-data.mjs 0 (before / after)
```
Zaostali test lokali stariji od 0 min: 0
Zaostali test korisnici stariji od 0 min: 0
Zaostale test kontakt poruke starije od 0 min: 0
---
Zaostali test lokali stariji od 0 min: 0
Zaostali test korisnici stariji od 0 min: 0
Zaostale test kontakt poruke starije od 0 min: 0
```
