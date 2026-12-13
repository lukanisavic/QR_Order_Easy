# M2 — Scrutiny report (Baza i autentikacija), first pass

_Validator: scrutiny (adversarial, read-only). Date: 2026-12-13. HEAD: e7cc91b (F019)._
_Features: F008–F019. Assertions: AS-024–AS-032, AS-034–AS-039, AS-045 (only "a rejected owner cannot enter the panel"), AS-057–AS-062, AS-081, AS-161, AS-162 (panel part), AS-163._
_Method: 10 parallel reviewers (F008–F010 together, then one per feature). Each got only the assertion text and the file list. I also ran the full suite locally, re-ran it in a clean worktree with CI's environment (no secrets), and checked the GitHub Actions history through the public API._

## Verdict: FAIL — 1 milestone-level blocker, 10 failed assertions (all major), 2 inconclusive

Locally, lint, typecheck and `npm test` all exit 0 (216/216 tests, 95.82% lines). That result depends on `.env.local` holding the live Supabase secret key.

**Blocker (milestone level): CI has been red on every commit since F008 (ec38fd2 … 94e4e16, 14 runs).** I reproduced the cause in a worktree without secrets:
- 9 live-database suites use `describe.skipIf(!have)` but call `createClient(url, secret)` directly in the `describe` body. Vitest still runs that body while collecting tests, so the suite crashes with `supabaseKey is required` instead of skipping. These are AS-024-live, AS-029-server, AS-030-live, AS-034-live, AS-057, AS-058, AS-060, AS-062 and AS-081.
- Even with those suites properly skipped, the coverage gate fails without a database: lines 89.81% and branches 87.21%, against a 90% threshold. `register-owner.ts` drops to 0% and `venue-access.server.ts` to 77%.
- The e2e job fails as well. AS-024, AS-029, AS-034 and AS-162 call `createClient(URL, process.env.SUPABASE_SECRET_KEY!)` with no guard. `tests/e2e/AS-029.spec.ts:30` is also stale: it expects `/\/$/` after logout, but since F016 logout redirects to `/prijava`. Its cleanup is not in `finally`.

As a result, no M2 database or auth behaviour is checked continuously. The M1 guarantee behind AS-169 (CI green) has regressed.

**Main security finding (major, affects AS-029, AS-039 and AS-045):** RLS (`supabase/migrations/20261213120000_rls_policies.sql`) never looks at `venues.status`. Pending, rejected and disabled owners and staff keep full read and write access through PostgREST using the public publishable key: menu, tables, orders, service requests, and the venue's name, logo and colour. The block exists only in the Next.js layouts.

## Per-assertion results

| AS | Result | Severity | Reason |
|---|---|---|---|
| AS-024 | PASS | — | The form renders exactly username/email/password/venueName (`register-form.tsx:11-16`), and the action reads only those keys. The unit test checks the exact input-name list; the e2e checks there are 4 visible inputs. |
| AS-025 | PASS | minor | Usernames are trimmed and lowercased, and the column is citext UNIQUE. A `23505` maps to `usernameTaken` after rollback. The live test covers uppercase duplicates and staff usernames. Untested: the race path (`23505` mapping) and username trimming. |
| AS-026 | PASS | minor | GoTrue enforces email uniqueness, and the live test covers an uppercase duplicate. The detection regex `/already (been )?registered\|exists/i` (`register-owner.ts:23`) is too broad: any GoTrue message containing "exists" shows "email taken". |
| AS-027 | PASS | minor | Enforced on the server with zod `min(8)`; boundary tests at 7 and 8, plus e2e. Zod counts UTF-16 code units, not bytes, so passwords over 72 bytes with Serbian diacritics show "generic" instead of a length message. |
| AS-028 | PASS | major (fragile) | Uses `createUser({ email_confirm: true })`. Only the live test checks `email_confirmed_at`, and that test crashes in CI. The unit action test mocks `registerOwner` entirely, so deleting `email_confirm: true` is caught only on a machine with secrets. |
| AS-029 | FAIL | major | The UI gate works (`panel/layout.tsx` → `requireRole`). But the live tests exercise `requirePanelAccess()`, which is dead code nothing in `src/` calls. The e2e never visits `/panel` and is stale (line 30). No test sends a real pending owner through the real layout, so deleting or swapping the `requireRole("panel")` line is not caught by any AS-029 test. RLS also lets pending owners write venue data directly. |
| AS-030 | PASS | — | The username is resolved to an email server-side through the admin client; no anon RPC leaks emails. Covered by the live and logic tests. |
| AS-031 | PASS | — | Input containing `@` is treated as an email; covered by the live test. Minor: staff can also log in with their internal `@staff.qr-order-easy.invalid` email. |
| AS-032 | FAIL | major | The message is identical, but the code paths differ. An unknown username returns right after one DB query (`login.ts:42-43`) and never calls `signInWithPassword` (bcrypt), so timing reveals which usernames exist. That defeats the "regardless of whether the user exists" intent. Unknown usernames are also never rate-limited, and a 429 is reported as wrong credentials. No test checks path equality. |
| AS-034 | PASS | major (fragile) | The role comes from `profiles.role` (DB), not `user_metadata`. `profiles_guard` blocks self-changes to role. The real-DB proof is the live test plus the e2e, and neither can run in CI. |
| AS-035 | PASS | major (fragile) | Server-side `signOut()` then redirect to `/prijava`. The e2e clicks logout and opens `/admin`, but it cannot run in CI. Safety against cookie replay depends on the layout using `getUser()` (the proxy uses `getClaims()`). Switching to `getClaims()` is not caught by any test. |
| AS-036 | PASS | — | Two layers: the proxy with normalised paths (M1 tests) plus `requireRole` in each layout. Minor: the e2e checks only the area roots. |
| AS-037 | PASS | — | `admin/layout.tsx` → `requireRole("admin")`. Covered by the mocked layout test, the live test and the e2e. |
| AS-038 | PASS | major (fragile) | `requireRole("panel")` lets in owners only, and the e2e checks all 6 sub-pages as staff. The check exists only in the layout: there is no role check in the proxy, and server actions or route handlers under `/panel` will not inherit it. `test_AS_038_owner_subpages_render` only checks that the pages render, so its name is misleading. |
| AS-039 | FAIL | major | The page gate covers owner and staff, and the status is read on every request. But "cannot use the panel" is not enforced in the DB (no RLS status check). No live or e2e test uses a disabled venue; the page tests mock `getVenueAccess`. Deleting `requireRole("osoblje")` from `osoblje/layout.tsx` is not caught by AS-039 tests. `afterLoginPath` is never tested with a disabled user. |
| AS-045 (partial) | FAIL | major | A rejected owner goes to `/na-cekanju` ("Zahtjev nije odobren") through the UI. The only e2e covering it (`AS-029.spec.ts`) currently fails (stale logout URL) and cannot run in CI. Rejected owners keep RLS write access. |
| AS-057 | PASS | minor | `orders_select` and `order_items` (via the order) are correct, and the composite FKs keep `venue_id` consistent. AS-060:89 has an exact-list positive control and AS-060:97 an admin re-read. Gaps: no test of owner A inserting an order into B; the order_items check (`every`) passes vacuously if the seed failed (insert on line 64 not checked). |
| AS-058 | FAIL | major | Update, delete and insert on B's rows are tested, with admin re-reads. Not caught: `categories_update` / `tables_update` WITH CHECK changed to `true`, which lets owner A move their own rows into venue B. The product move test (AS-081:119) is blocked by the composite FK, not the policy. `categories_insert with check (true)` is not caught either. UPDATE/DELETE USING mutations are masked by the SELECT policy. |
| AS-059 | FAIL | major | Orders and tables are tested with exact lists. Not caught: (1) staff reading `order_items` or `service_requests` of B (only owners and anon query those tables); (2) privilege escalation: staff A updating their own `profiles.venue_id` to B is blocked only by one line in `profiles_guard` (sql:74), which no test exercises, since only `role` is tested. Removing that line gives staff full access to venue B with every test still green. |
| AS-060 | INCONCLUSIVE | major | No guest access path exists yet (no RPC, no device token, no anonymous auth). The test uses the bare anon key, which has no table grants, so it passes even with RLS disabled. The error is swallowed by `data ?? []`, and there is no positive control. Also owned by F047; re-check then. |
| AS-061 | INCONCLUSIVE | major | Same as AS-060: the anon UPDATE fails on missing grants, not on RLS or status rules. Also owned by F050. |
| AS-062 | PASS | minor | Anon has every privilege revoked; live check: zero anon grants, no views, no storage. The authenticated exact-list checks are strong. Minor: the anon checks don't assert error `42501`, so a network error or wrong URL also "passes". |
| AS-081 | PASS | minor | Delete and insert are owner-only. `products_guard` blocks staff changes to price, name and category_id, each tested, and the delete is re-read through admin. Minor: price is not re-read; description, is_hidden and position are guarded but untested. |
| AS-161 | FAIL | major | Re-auth before change, own session only, same min length as registration. But every AS-161 test mocks `signInWithPassword` and `updateUser`. No test shows the new password works and the old one fails; turning `update` into a no-op that returns `{error:null}` passes everything. The DoD's Playwright flow does not exist. Other sessions are not revoked after the change. |
| AS-162 | PASS | minor | The panel part is now present: with no cookie the app falls back to `sr`, and all three layouts render the switch. No hardcoded Serbian strings found. The e2e covers only the owner panel and cannot run in CI. Admin and staff defaults are unit-mocked only. |
| AS-163 | FAIL | major | `setLocale` sets `NEXT_LOCALE` (path `/`, 1 year, lax). The e2e reloads and re-checks, which is a real persistence check, but it cannot run in CI and covers only the owner. The unit test asserts `maxAge: expect.any(Number)` against a mock. Not caught: `maxAge: 60` and `path: "/panel"`; the latter would break `/admin`, `/osoblje` and `/nalog`. "Remembered" is per device, not per user; this needs a product decision. |

Severity count: blocker 1 (CI, milestone level). Failed assertions: AS-029, AS-032, AS-039, AS-045, AS-058, AS-059, AS-161, AS-163 are major (behaviour mostly works, but tests would not catch the regression); none is "not met" in the UI sense. AS-060 and AS-061 are inconclusive.

## Other findings

- **major — fails open on unknown values:** `resolveVenueAccess` `default:` → `allowed` (`venue-access.ts:32-33`), and `homeFor` sends any non-staff allowed role to `/panel` (`roles.ts:16`). A new enum value would get full access.
- **major — the gate exists only in layouts:** no future server action, route handler or panel data loader is protected by default. Layouts don't re-run on client navigation between sibling pages. Every later feature that adds panel actions must call `requireRole` itself. Put this in the worker specs.
- **major — registration rollback:** rollback paths are untested, and rollback failures are swallowed (`register-owner.ts:34-36`, empty catch, no Sentry), which can leave orphan auth users. A sign-in failure after a successful registration returns "generic" even though the account exists. The public form uses the admin API, which bypasses Supabase sign-up rate limits and CAPTCHA.
- **major — shared locale cookie:** the panel, landing page and future guest menu all read the same `NEXT_LOCALE` on path `/`. AS-116/AS-117 say the guest menu is Serbian only, so the guest-menu feature must hard-code `sr`.
- **minor:** `requirePanelAccess` and `panelRedirectFor` are dead code with a different policy: they would let staff and superadmin into `/panel`, and no-profile users go to `/na-cekanju`.
- **minor:** a logged-in user with no profile lands back on `/prijava` with the session still active and no message.
- **minor:** `orders.accepted_by` / `served_by`, `service_requests.resolved_by` and `order_items.product_id` can reference another venue's rows (plain FKs, and the guards don't cover them). Staff can forge the `*_by_name` snapshots. Owners can edit `order_items.price_snapshot`.
- **minor:** `venues_guard` is tested only for `status`; dropping `trial_ends_at` or `paid_until` from it (an owner extending their own trial) is not caught.
- **minor:** the live tests find users with `listUsers({perPage:1000})`, so the "no user created" checks become vacuous above 1000 users. Cleanup ignores errors.
- **minor:** `AS-057-orders-schema.test.ts:137-139` (daily_number 1 then 2) can flake around midnight in Europe/Podgorica.
- **minor:** `changePassword` maps 429 and network errors to "wrong current password".
- Process note: the F018 reviewer read the F018 handoff and plan on its own initiative. Its conclusions are confirmed from the code (all AS-161 tests mock Supabase; there is no e2e).

## Recommended follow-up features

**FU-1 (blocker) — CI green again with real DB checks.** Make every live suite create its Supabase clients inside `beforeAll` (or in a guard) so a missing key skips instead of crashing. Under `CI=true`, the suites should fail loudly if secrets are missing, rather than skip. Give CI a real test database: either GitHub Actions secrets for a dedicated test Supabase project, or `supabase start` with the migrations applied. Pass `SUPABASE_SECRET_KEY` to both the `verify` and `e2e` jobs. Add mocked unit tests for `register-owner.ts` (happy path, `email_exists`, `23505` race, each rollback branch, rollback failure) so the coverage gate holds even without a DB. Guard every e2e spec that needs the secret. Fix `tests/e2e/AS-029.spec.ts:30` to expect `/prijava`, and move all e2e cleanup into `finally`. Done when the GitHub Actions run on the new HEAD is green for both jobs, with the live suites actually executing (not skipped) in the log.

**FU-2 (major) — Enforce venue status in the database, and fail closed.** Add `private.venue_is_live()`: security definer, `search_path=''`, true only when the caller's venue status is `trial` or `active`. AND it into the owner and staff branches of every select, insert, update and delete policy on venues (update only), categories, products, tables, orders, order_items and service_requests. Superadmin is unaffected. Change `resolveVenueAccess` to allow only `trial`/`active` explicitly, with an exhaustive `never` check. Change `homeFor` to send `owner` to `/panel` explicitly and unknown roles to `/prijava`. Delete `requirePanelAccess` and `panelRedirectFor`, or align them with `requireRole`. Live tests: owners and staff of pending, rejected and disabled venues get 0 rows or a 42501 on every table through REST, and regain access when the venue is set back to active.

**FU-3 (major) — Close the holes in the RLS isolation tests.** Add live tests that would fail under these mutations:
- owner A moves their own category or table into venue B (`update ... set venue_id = B`);
- owner A inserts a category, table, order or service_request into B;
- staff A reads B's order_items and service_requests;
- staff A updates their own `profiles.venue_id` or `username` (must fail; consider also adding `venue_id = app_venue_id()` to the `profiles_update` WITH CHECK);
- owner changes `trial_ends_at` / `paid_until` (must fail);
- staff changes `description`, `is_hidden` or `position` (must fail).

In addition:
- Anon calls assert `error.code === '42501'` instead of `data ?? []`.
- Every seed insert is checked; order_items get a positive control.
- Write attempts are also made without `.select()`, and verified by an admin re-read, so the UPDATE/DELETE USING clauses are tested on their own.

**FU-4 (major) — Test the real gate, not dead code (AS-029, AS-039, AS-045).** Live integration tests that call the real `requireRole("panel")` and `requireRole("osoblje")` with real sessions for pending, rejected and disabled owners and staff, and assert the redirect targets. Add `afterLoginPath` cases for disabled and pending users with `next=/panel/...`. Playwright (running in CI after FU-1):
- a pending owner opening `/panel` and `/panel/proizvodi` lands on `/na-cekanju`;
- a rejected owner sees "Zahtjev nije odobren";
- a disabled owner and a disabled staff member opening `/panel` and `/osoblje` land on `/iskljucen` with the message.

**FU-5 (major) — Equal-cost login failure (AS-032).** When the username does not resolve, still call `signInWithPassword` with a fixed non-existent email and the supplied password, so both paths do the same work. Map 429 and network errors to `generic`, not `invalidCredentials`. Add a unit test that asserts `signIn` is called exactly once for unknown-user, wrong-password and good-login cases, and that each failure returns the identical result object. Optionally add app-level throttling per identifier and IP.

**FU-6 (major) — Prove that changing the password works (AS-161).** Add a Playwright or live test against a seeded owner: log in, change the password at `/nalog`, log out; logging in with the new password succeeds and with the old one fails. Assert that `signInWithPassword` receives the session email, not form input. After a successful change, call `signOut({ scope: 'others' })`, and test that an older session's cookie no longer reaches `/panel`. Map 429 and network errors to `generic`. Make the length-consistency test import `registerSchema` rather than hard-coding 8.

**FU-7 (major) — Make "remembered" robust (AS-163) and coordinate the shared cookie.** The unit test asserts the exact cookie attributes: `path: "/"` and `maxAge >= 31536000`. Extend the e2e to the admin and staff panels and to logout followed by login. Decide, and record as a new assertion if needed, whether the language is per user (profile column) or per device. Add a note to the guest-menu features (AS-116/AS-117) that the guest menu must ignore `NEXT_LOCALE`. Show a toast when `setLocale` fails, as the F019 spec requires.

**FU-8 (minor) — Registration hardening.** Validate the password as at most 72 bytes (`TextEncoder`), with a matching length message on registration, change-password and login. Detect existing emails by GoTrue `code` only (`email_exists`, `user_already_exists`). Report rollback failures and `{error:"generic"}` paths to Sentry. If sign-in fails after a successful registration, redirect to `/prijava` with a notice. Replace `listUsers({perPage:1000})` lookups in tests with lookups by id or email.

---

## Appendix A — local `npm run lint` (HEAD e7cc91b)

```

> qr-order-easy@0.1.0 lint
> eslint .

EXIT 0
```

## Appendix B — local `npm run typecheck`

```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```

## Appendix C — local `npm test` (with .env.local secrets present)

```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  37 passed (37)
      Tests  216 passed (216)
   Start at  08:56:02
   Duration  149.99s (tests 71%, environment 17%, setup 7%, import 4%, worker 1%)

    Isolate  37 workers spawned · ~809ms startup each (spawn + environment, per file)
             at least ~29.14s faster with isolate: false — reuses workers across files instead of one per file

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.21 |    93.44 |   94.28 |   95.82 |                   
 ...(auth)/prijava |   96.15 |       90 |      80 |     100 |                   
  actions.ts       |   92.85 |       75 |      50 |     100 | 12                
 src/app/iskljucen |      75 |      100 |      50 |   71.42 |                   
  page.tsx         |      75 |      100 |      50 |   71.42 | 10-11             
 src/app/nalog     |   94.59 |      100 |      90 |   94.11 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 9-10              
 src/components    |     100 |       75 |     100 |     100 |                   
  ...-switcher.tsx |     100 |       75 |     100 |     100 | 29                
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/auth      |   92.65 |     90.9 |      95 |   93.75 |                   
  ...e-password.ts |     100 |    93.33 |     100 |     100 | 41-42             
  login.ts         |   96.96 |    96.55 |     100 |     100 | 32                
  ...ster-owner.ts |   63.63 |       64 |      50 |   67.85 | ...33,41-42,50-52 
  ...ess.server.ts |     100 |    92.85 |     100 |     100 | 21                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 563               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.21% ( 418/439 )
Branches     : 93.44% ( 285/305 )
Functions    : 94.28% ( 99/105 )
Lines        : 95.82% ( 367/383 )
================================================================================
EXIT 0
```

## Appendix D — CI-equivalent `vitest run --coverage` (clean worktree of e7cc91b, no .env, CI=true, dummy public env as in ci.yml)

Note: the AS-169 build failure in this run is an artifact of the local node_modules junction (Turbopack refuses files outside the workspace root). It is NOT the CI failure cause. The 9 "supabaseKey is required" suite failures are the real cause, and they match the GitHub Actions `verify` job failing at `npm test`.

```

 RUN  v5.1.2 C:/Users/Korisnik/AppData/Local/Temp/claude/s/858810889335/scratchpad/ci-wt
      Coverage enabled with v8

 ❯ tests/unit/AS-169.test.ts (4 tests | 1 failed) 17616ms
   ❯ AS-169 typecheck and lint pass without errors (4)
     × test_AS_169_build_passes 2518ms
 ❯ tests/unit/AS-060-rls-isolation.test.ts (0 test)
 ❯ tests/unit/AS-057-orders-schema.test.ts (0 test)
 ❯ tests/unit/AS-081-rls-policies.test.ts (0 test)
 ❯ tests/unit/AS-062-schema.test.ts (0 test)
 ❯ tests/unit/AS-058-menu-schema.test.ts (0 test)
 ❯ tests/unit/AS-024-register-owner-live.test.ts (0 test)
 ❯ tests/unit/AS-030-login-live.test.ts (0 test)
 ❯ tests/unit/AS-029-venue-access-server.test.ts (0 test)
 ❯ tests/unit/AS-034-roles-live.test.ts (0 test)

⎯⎯⎯⎯⎯⎯ Failed Suites 9 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/AS-024-register-owner-live.test.ts [ tests/unit/AS-024-register-owner-live.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-024-register-owner-live.test.ts:16:17
     14|
     15| describe.skipIf(!have)("F013 registracija vlasnika (živa baza)", () =>…
     16|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     17|   const sfx = Date.now().toString(36);
     18|   const mk = (tag: string, over: object = {}) => ({

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/10]⎯

 FAIL  tests/unit/AS-029-venue-access-server.test.ts [ tests/unit/AS-029-venue-access-server.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ Module.createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-029-venue-access-server.test.ts:47:17
     45|
     46| describe.skipIf(!have)("F014 server provjera (živa baza)", () => {
     47|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     48|   const sfx = Date.now().toString(36);
     49|   const users: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/10]⎯

 FAIL  tests/unit/AS-030-login-live.test.ts [ tests/unit/AS-030-login-live.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-030-login-live.test.ts:17:17
     15|
     16| describe.skipIf(!have)("F015 prijava (živa baza)", () => {
     17|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     18|   const sfx = Date.now().toString(36);
     19|   const pw = "Lozinka-123";

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/10]⎯

 FAIL  tests/unit/AS-034-roles-live.test.ts [ tests/unit/AS-034-roles-live.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ Module.createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-034-roles-live.test.ts:26:17
     24|
     25| describe.skipIf(!have)("F016 guard po ulozi (živa baza)", () => {
     26|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     27|   const sfx = Date.now().toString(36);
     28|   const userIds: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/10]⎯

 FAIL  tests/unit/AS-057-orders-schema.test.ts [ tests/unit/AS-057-orders-schema.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-057-orders-schema.test.ts:16:17
     14| describe.skipIf(!have)("AS-057 / AS-059 porudžbine i stolovi su izolov…
     15|   const anon = createClient(url as string, anonKey as string, opts);
     16|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     17|   const suffix = Date.now().toString(36);
     18|   const venueIds: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/10]⎯

 FAIL  tests/unit/AS-058-menu-schema.test.ts [ tests/unit/AS-058-menu-schema.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-058-menu-schema.test.ts:16:17
     14| describe.skipIf(!have)("AS-058 lokal A ne mijenja meni lokala B (živa …
     15|   const anon = createClient(url as string, anonKey as string, opts);
     16|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     17|   const suffix = Date.now().toString(36);
     18|   const venueIds: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/10]⎯

 FAIL  tests/unit/AS-060-rls-isolation.test.ts [ tests/unit/AS-060-rls-isolation.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-060-rls-isolation.test.ts:19:17
     17| describe.skipIf(!have)("F012 izolacija podataka (živa baza, prefiks te…
     18|   const anon = createClient(url as string, anonKey as string, opts);
     19|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     20|   const suffix = Date.now().toString(36);
     21|   const venueIds: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/10]⎯

 FAIL  tests/unit/AS-062-schema.test.ts [ tests/unit/AS-062-schema.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-062-schema.test.ts:16:17
     14| describe.skipIf(!have)("AS-062 neprijavljen korisnik ne čita profile i…
     15|   const anon = createClient(url as string, anonKey as string, opts);
     16|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     17|   const suffix = Date.now().toString(36);
     18|   const venueIds: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/10]⎯

 FAIL  tests/unit/AS-081-rls-policies.test.ts [ tests/unit/AS-081-rls-policies.test.ts ]
Error: supabaseKey is required.
 ❯ new SupabaseClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/SupabaseClient.ts:324:29
 ❯ createClient ../../../../../../../../Desktop/QR_Order_Easy/exexutor/QR_Order_Easy/node_modules/@supabase/supabase-js/src/index.ts:67:10
 ❯ tests/unit/AS-081-rls-policies.test.ts:18:17
     16| describe.skipIf(!have)("F011 RLS politike (živa baza)", () => {
     17|   const anon = createClient(url as string, anonKey as string, opts);
     18|   const admin = createClient(url as string, secret as string, opts);
       |                 ^
     19|   const suffix = Date.now().toString(36);
     20|   const venueIds: string[] = [];

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[9/10]⎯


⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/AS-169.test.ts > AS-169 typecheck and lint pass without errors > test_AS_169_build_passes
AssertionError: expected [Function] to not throw an error but 'Error: npm run build failed\n\n> qr-o…' was thrown

- Expected:
undefined

+ Received:
"Error: npm run build failed

> qr-order-easy@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
✓ Running next.config.ts took 585ms
⚠ No build cache found. Please configure build caching for faster rebuilds. Read more: https://nextjs.org/docs/messages/no-cache
Attention: Next.js now collects completely anonymous telemetry regarding usage.
This information is used to shape Next.js' roadmap and prioritize features.
You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
https://nextjs.org/telemetry

- Cache Components enabled
- Partial Prefetching enabled
- Experiments (use with caution):
  · clientTraceMetadata

  Creating an optimized production build ...


> Build error occurred
Error: Turbopack build failed with 1 error:
./src/app
Error: Could not find the Next.js package (next/package.json)
Resolved from: C:\\Users\\Korisnik\\AppData\\Local\\Temp\\claude\\s\\858810889335\\scratchpad\\ci-wt\\src\\app
Filesystem root used for resolution: C:\\Users\\Korisnik\\AppData\\Local\\Temp\\claude\\s\\858810889335\\scratchpad\\ci-wt

Possible causes:
  - node_modules is being reorganized by a concurrent install (e.g. pnpm adding a package with a `next` peer dependency). This is transient and should clear once the install completes.
  - node_modules/next was removed, renamed, or has a broken symlink.
  - The workspace root is incorrect — see turbopack.root in the Next.js config docs for how to configure it.
  - In a monorepo, the Next.js package may only exist in a directory above the closest directory containing a package manager lockfile. The workspace root is detected by locating the nearest package manager lockfile.
  - Next.js is installed globally rather than as a project dependency. This is not supported; install it locally.

Note: To ensure a hermetic build and a portable cache, files outside of the workspace root are not compiled.

https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory


    at printBuildErrors (C:\\Users\\Korisnik\\Desktop\\QR_Order_Easy\\exexutor\\QR_Order_Easy\\node_modules\\next\\dist\\build\\print-build-errors.js:134:15)
    at turbopackBuild (C:\\Users\\Korisnik\\Desktop\\QR_Order_Easy\\exexutor\\QR_Order_Easy\\node_modules\\next\\dist\\build\\turbopack-build\\impl.js:160:69)
    at async Span.traceAsyncFn (C:\\Users\\Korisnik\\Desktop\\QR_Order_Easy\\exexutor\\QR_Order_Easy\\node_modules\\next\\dist\\trace\\trace.js:168:20)
    at async C:\\Users\\Korisnik\\Desktop\\QR_Order_Easy\\exexutor\\QR_Order_Easy\\node_modules\\next\\dist\\build\\index.js:994:99
    at async Span.traceAsyncFn (C:\\Users\\Korisnik\\Desktop\\QR_Order_Easy\\exexutor\\QR_Order_Easy\\node_modules\\next\\dist\\trace\\trace.js:168:20)
    at async build (C:\\Users\\Korisnik\\Desktop\\QR_Order_Easy\\exexutor\\QR_Order_Easy\\node_modules\\next\\dist\\build\\index.js:491:16)
"

 ❯ tests/unit/AS-169.test.ts:31:44
     29|
     30|   it("test_AS_169_build_passes", () => {
     31|     expect(() => run("npm run build")).not.toThrow();
       |                                            ^
     32|   }, 600_000);
     33|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[10/10]⎯


 Test Files  10 failed | 27 passed (37)
      Tests  1 failed | 163 passed (164)
   Start at  08:58:55
   Duration  71.25s (environment 41%, tests 32%, setup 16%, import 7%, transform 2%, worker 2%)

Environment  jsdom was created 37 times · 25.38s total, 41% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

EXIT 1
```

## Appendix E — CI-equivalent coverage with the live suites and AS-169 excluded (what CI would get if the suites skipped correctly)

```
Test Files  27 passed (27)
     Tests  160 passed (160)
All files          |   89.06 |    87.21 |   92.38 |   89.81 |
  ...ster-owner.ts |       0 |        0 |       0 |       0 | 12-54
  ...ess.server.ts |   72.72 |    71.42 |   66.66 |   77.77 | 28-31
ERROR: Coverage for lines (89.81%) does not meet global threshold (90%)
ERROR: Coverage for branches (87.21%) does not meet global threshold (90%)
```

## Appendix F — GitHub Actions history (public API)

```
ec38fd2 (F008) … 94e4e16 (Mission state F012–F018): 14 consecutive runs, conclusion=failure
Latest run jobs: verify -> lint success, typecheck success, npm test FAILURE, build skipped
                 e2e    -> playwright test FAILURE
Last green: 705f2ab (M1 GREEN)
e7cc91b (F019) not yet pushed / no run found.
```
