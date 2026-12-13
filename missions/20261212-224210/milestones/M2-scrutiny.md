# M2 — Scrutiny report (Baza i autentikacija), second pass

_Validator: scrutiny (adversarial, read-only). Date: 2026-12-13. HEAD: c4b296b (after F120)._
_The first-pass report is in git history (`git show c4b296b:missions/20261212-224210/milestones/M2-scrutiny.md`)._
_Features: F008–F019 plus follow-ups F113–F120. Method: 9 parallel reviewers (F113, F114, F115, F116, F117, F118, F119, F120, and one for role routing F015–F017). Each got only the assertion text and the file list, not the handoffs. The key reviewer claims were re-checked by hand against the code: FK masking, profiles_select, the rowCounts helper, and login.ts. The full suite was run locally against the hosted DB._

## Verdict: FAIL — 0 blockers, 2 assertions failed (major), 2 inconclusive (deferred to M5)

Locally: lint exit 0, typecheck exit 0, `npm test` exit 0 (43 files, 277/277 tests, 0 skipped; lines 98.11%, branches 95.3%). The CI design is sound:
- `tests/setup.ts` throws under `CI` + `CI_REAL_DB=1` when keys are missing.
- `scripts/ci-supabase-env.sh` fails if a key is empty.
- e2e specs use `test.skip(!SECRET && !CI)`.
- `supabase start` applies all 7 migrations.

So CI cannot go green with the DB tests silently skipped. I did not re-check the GitHub Actions runs myself (private repo, and I did not read `.env`). The run log says runs 49094762264 and later are green.

All first-pass blockers and most majors are closed:
- CI is green against a real DB.
- `venue_is_live()` is part of the RLS policies.
- The real `requireRole` gate is tested with real sessions, and the e2e checks pending, rejected and disabled users.
- An e2e proves the password change (the new password works, the old one fails, other sessions are revoked).
- Locale cookie attributes are asserted exactly, and the e2e covers all 3 roles.
- Login always calls `signInWithPassword` exactly once.

Two assertions still fail, for the reasons below.

## Per-assertion results

| AS | Result | Severity | Reason |
|---|---|---|---|
| AS-024 | PASS | — | The action reads exactly 4 fields (`registracija/actions.ts:11-16`), so extra POST fields are ignored. The e2e asserts 4 visible inputs (`tests/e2e/AS-024.spec.ts:10`) and runs in CI. |
| AS-025 | PASS | minor | Trim + lowercase, one citext UNIQUE column across owners and staff. The live test covers an uppercase duplicate and a staff username. The 23505 race path is tested only with a mock, and any 23505 (even a PK conflict) is shown as `usernameTaken` without a Sentry report (`register-owner.ts:58`). |
| AS-026 | PASS | — | Detection by GoTrue `code` only (`register-owner.ts:27`). The live test runs against real GoTrue with an uppercase duplicate, and a mock confirms message text alone is ignored. |
| AS-027 | PASS | minor | `min(8)` with boundaries 7/8 and a 72-byte limit tested with multibyte "č". `min(8)` counts UTF-16 units, so 4 emoji pass. No exact 73-byte case. |
| AS-028 | PASS | — | `email_confirm: true`. The live test checks `email_confirmed_at` and that sign-in works, and it now runs in CI against the local stack, so removing the flag is caught. |
| AS-029 | PASS | major (fragile) | The real `requireRole("panel"/"osoblje")` with real pending sessions goes to `/na-cekanju` (unit `AS-029-venue-access-server.test.ts:105-110,135-140`), and the e2e visits `/panel`, `/panel/proizvodi` and `/osoblje` (`AS-039.spec.ts:92-98`). RLS denies data. Fragile: see the AS-039 test gaps (non-live writes are covered for only 2 of 6 tables, and errors count as 0 rows). |
| AS-030 | PASS | — | Username → profiles → `getUserById` email. Unit and live tests (staff login, case-insensitive owner login). |
| AS-031 | PASS | — | An identifier with `@` is treated as an email. The live test covers owner and superadmin login by email (`AS-030-login-live.test.ts:62-65`). |
| AS-032 | PASS | minor | Unknown user, wrong password and bad input all return `invalidCredentials`, and the test asserts `signIn` is called exactly once in every case (`AS-030-login-logic.test.ts:51-66`), so an early return would be caught. A timing difference remains: a known username makes 2 admin round trips against 1 for an unknown one, and GoTrue does not run bcrypt for a non-existent email, so the comment "same work (bcrypt)" at `login.ts:39` is wrong. Not counted as an assertion failure, because AS-025/AS-026 deliberately reveal username and email existence on the registration form anyway. |
| AS-034 | PASS | — | The role comes from DB `profiles`. The e2e checks all 3 landing pages (`AS-034.spec.ts:53,61,67`) in the CI e2e job; the live unit test runs in verify. |
| AS-035 | PASS | major (fragile) | Logout calls `signOut` and redirects; the e2e checks `/admin` → `/prijava` after logout (superadmin only). Replaying the old cookie is never tested: the live test's `signOut()` clears the client's local session, so switching `requireRole` from `getUser()` to `getClaims()` would not be caught by any real-DB test. |
| AS-036 | PASS | — | The proxy covers /admin, /panel, /osoblje and /nalog and fails closed on a `getClaims` error. Layouts re-check. The e2e covers anonymous visits to all three panel roots. |
| AS-037 | PASS | — | The e2e covers owner and staff on `/admin` (redirected to `/panel` and `/osoblje`), and the live unit test agrees. |
| AS-038 | PASS | minor | The e2e opens each of the 6 sub-pages as staff and asserts a redirect to `/osoblje` (`AS-034.spec.ts:70-73`). Protection lives only in the layout; future server actions must check the role themselves. |
| AS-039 | FAIL | major | **The behaviour gap exists today:** `profiles_select` (`20261213120000_rls_policies.sql:56-59`) has no `venue_is_live()` in its owner branch, and F114 left it that way on purpose. The owner of a **disabled** venue can still read all staff profiles (usernames, display names) through PostgREST. That is panel data, so "cannot use the panel" is not fully met. **The tests cannot catch regressions:** the non-live test (`AS-029-rls-venue-status.test.ts:100-128`) checks inserts only on categories and tables. Removing `venue_is_live` from `products_insert`, `orders_insert`, `order_items_*`, `service_requests_insert/update`, `tables_update/delete` or `categories_delete` would pass. `rowCounts` (`:79`) counts an error as 0 rows, and the writes use `data ?? []`, which passes on any error. `orders.delete` and the staff `orders.update` are never re-read through admin. The UI gate itself is fine (unit + e2e `/iskljucen`). |
| AS-045 (partial) | PASS | major (fragile) | The real gate sends a rejected owner to `/na-cekanju`. The e2e checks the "Zahtjev nije odobren" heading (`AS-039.spec.ts:108-113`) and the registration→rejection flow (`AS-029.spec.ts:27-30`). RLS denies data. Same test-coverage fragility as AS-039. |
| AS-057 | PASS | minor | Positive control with exact list plus an admin re-read (`AS-081-rls-policies.test.ts:100-110`). Owner A inserting order, item or request into B is checked with error + admin count (`AS-058-rls-isolation-gaps.test.ts:137-149`). Some reads still use `data ?? []` without an error check (`AS-057-orders-schema.test.ts:80-86`). |
| AS-058 | FAIL | major | **The "move own row into B" tests check the foreign keys, not the policy.** The composite FKs `(category_id, venue_id)` and `(table_id, venue_id)` are ON UPDATE NO ACTION:<br>- `gaps:116` moves `a.cat`, which `a.prod` still references.<br>- `gaps:118` moves `a.tbl`, which `a.ord` and a service request reference.<br>- `AS-081:124` moves `prodA` without changing `category_id`.<br>All three fail on the FK whatever the policy says. Changing the WITH CHECK clause of `categories_update`, `tables_update` or `products_update` to `true` would leave every test green. A real attack the FK allows is still untested: owner A runs `update({venue_id: B, category_id: <B's category>})` on their own product (no trigger covers owners; only WITH CHECK blocks it). This was finding FU-3 in the first pass and is still open. |
| AS-059 | PASS | minor | Positive controls (`gaps:154-157`, `AS-081:137-142`). Staff A cannot read B's order_items, service_requests, tables or orders. |
| AS-060 | INCONCLUSIVE | — | No guest access path exists yet. Deferred to M5 (F047), per the orchestrator's decision. |
| AS-061 | INCONCLUSIVE | — | Same as AS-060. Deferred to M5 (F050). |
| AS-062 | PASS | minor | Anon profiles read and anon orders insert assert `42501` (`gaps:210,212`); live check that anon has no grants. Venues and other anon reads still accept empty data (`AS-062-schema.test.ts:229-230`). |
| AS-081 | PASS | — | Staff changes to price, name and category, and staff product delete, are re-read through admin (`AS-081:169-183`). Description, is_hidden, position and price are re-read (`gaps:194-202`), with a positive control (`is_unavailable`, `:204`). |
| AS-161 | PASS | minor | Re-auth uses the session email (a unit test injects a form `email` and checks it is ignored). The e2e (`AS-161.spec.ts:61-66`) proves the new password works and the old one fails, and that the older session loses `/panel`; it runs in CI. A no-op `updateUser` would be caught by the e2e. Minor: if `revokeOthers` fails after a successful change, the user sees a `generic` error (`change-password.ts:84-85`) and is not told the password did change; this case has no test. |
| AS-162 | PASS | — | The locale comes only from the cookie and Accept-Language is never read. Invalid cookie values fall back to `sr` (tested). The e2e checks Serbian for all 3 roles and runs in CI. |
| AS-163 | PASS | — | `setLocale` validates input, and the cookie is asserted exactly (`path:"/"`, `maxAge:31536000`, `sameSite:"lax"`; `AS-162-panel-language.test.tsx:60`). The e2e covers all 3 roles through switch, reload, `/nalog`, logout and login in English. |

**Count:** FAIL 2 (AS-039, AS-058; both major, no blocker), INCONCLUSIVE 2 (AS-060/061, deferred by decision), PASS 22. Of the passes, 3 are major (fragile): AS-029, AS-035 and AS-045.

## Other findings (not tied to a failed assertion)

- **major — registration rollback ignores returned errors.** `register-owner.ts:35-43` only catches thrown exceptions, but supabase-js reports a failed `venues.delete()` or `auth.admin.deleteUser()` as a returned `{ error }`, which is never checked. A failed cleanup can leave orphan auth users or pending venues with no Sentry event. The mock test simulates only a throw, so it mirrors the implementation's assumption.
- **major — no limit on registration abuse.** Admin `createUser` bypasses GoTrue sign-up limits and CAPTCHA, and `supabase/config.toml:9` sets `sign_in_sign_ups = 100000`. A script can flood the superadmin approval queue with confirmed accounts.
- **major — the login throttle is weak.** It lives in memory, per serverless instance (`login-throttle.ts:7`), and by the file's own comment it is the only brute-force defence. Sending about 5000 junk identifiers evicts a victim's counter (`MAX_KEYS`, oldest-first), and username and email for the same account are separate keys. Anyone can lock out a known username for 15 minutes (there is no per-IP part).
- **minor — `getVenueAccess` ignores DB errors** (`venue-access.server.ts:12-21`). A temporary DB failure sends a logged-in user to `/prijava` with no message and no Sentry event. It fails closed but invisibly.
- **minor — the layout gate is the only app-level check.** It does not re-run on client-side navigation between sibling pages, and it does not protect future server actions or route handlers. No unit test imports `panel/layout.tsx` or `osoblje/layout.tsx`, so a removed `requireRole` is caught only by the e2e.
- **minor — the `profiles_update` migration (20261213140000) is never tested on its own.** `profiles_guard` rejects first, so deleting the migration leaves every test green.
- **minor — test hygiene.**
  - Some e2e and live setups ignore insert errors (`AS-162.spec.ts:19-24`, `AS-039.spec.ts:70-72`, `AS-081 seedRaw .data!`).
  - Cleanup loops ignore errors.
  - `AS-081:183` depends on test order.
  - `AS-057:146-151` (`daily_number`) can flake around Europe/Podgorica midnight.
  - CI runs only `desktop-chromium` (pixel-7 never runs), and Playwright `retries: 1` in CI can hide flakes.
- **minor — locally, live tests load `.env` and write to the hosted project** (data-pollution risk). CI uses the local stack.
- **nit:** `Pending.disabledTitle/disabledBody` keys are unused; `test_AS_029_disabled_owner_is_sent_to_deactivated_screen` actually tests AS-039; `AS-162-panel-language.test.tsx:61` compares a constant with itself.

## Recommended follow-up features

**FU-1 (major, AS-058) — Policy-only tests for cross-venue moves.** Rewrite the "move into venue B" tests so that only the RLS WITH CHECK clause can stop them:
- move a category that has no products;
- move a table that has no orders or service requests;
- move owner A's own product with `update({ venue_id: B, category_id: <B's category id> })`, which satisfies the composite FK.

Each case must assert an RLS error and re-read `venue_id` through the admin client. Acceptance: temporarily setting the WITH CHECK clause of `categories_update`, `tables_update` or `products_update` to `(true)` on a local stack makes the matching test fail. Record the mutation run in the handoff.

**FU-2 (major, AS-039; hardens AS-029 and AS-045) — Close the disabled-venue leak and test the full non-live matrix.** Add a migration that ANDs `private.venue_is_live()` into the owner branch of `profiles_select`. Keep the `id = auth.uid()` branch so users can still read their own row. Optionally also require it in `profiles_update` for non-superadmins. Extend `AS-029-rls-venue-status.test.ts` so that, for pending, rejected and disabled venues, it tests every owner and staff operation the policies allow while live:
- insert into products, orders, order_items and service_requests;
- update and delete on categories, tables, products, order_items and service_requests;
- owner reading staff profiles.

`rowCounts` must require `error === null` and fail otherwise. Writes must assert an error, or `error === null` with 0 rows, and every write must be re-read through admin (including `orders.delete` and the staff `orders.update`). Acceptance: removing `venue_is_live` from any single policy makes at least one test fail.

**FU-3 (major, not blocking M2 — can be scheduled before launch/M9) — Registration and login abuse hardening.** In `register-owner.ts`, check the returned `{ error }` of every rollback call and report failures to Sentry, with unit tests where the mock returns `{error}` instead of throwing. Map a 23505 to `usernameTaken` only when the constraint is the username unique index; anything else goes to `generic` plus Sentry. Add a registration throttle (per IP and per email). Move the login throttle to a shared store (Postgres table or Upstash) keyed per identifier and per IP, so it holds across serverless instances and cannot be flushed by key eviction. Remove or correct the misleading "same work (bcrypt)" comment in `login.ts`.

**FU-4 (minor) — Test strictness and observability.**
- Replace `data ?? []` negative read checks with `error === null && data.length === 0` (or an explicit `42501`) in the AS-057, AS-058, AS-060, AS-062 and AS-081 live suites.
- Add a cookie-replay test for AS-035: capture the access token, sign out on the server, call the guard with a client using the old token, and assert a redirect to `/prijava`.
- Add unit tests that import `panel/layout.tsx` and `osoblje/layout.tsx` and assert `requireRole` is called with the right area.
- Have `getVenueAccess` report query errors to Sentry.
- After a successful password change where revoking other sessions fails, show a specific message ("password changed, other sessions could not be signed out"), and add a test for it.
- Check seed and insert errors in the e2e specs, and put cleanup in `finally` with errors logged.

---

## Appendix A — local `npm run lint` (HEAD c4b296b)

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

## Appendix C — local `npm test` (vitest --coverage, live DB from .env.local)

```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  43 passed (43)
      Tests  277 passed (277)
   Start at  11:07:30
   Duration  270.40s (tests 59%, environment 23%, setup 10%, import 7%, worker 1%, transform 1%)

    Isolate  43 workers spawned · ~1.72s startup each (spawn + environment, per file)
             at least ~72.42s faster with isolate: false — reuses workers across files instead of one per file

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.54 |     95.3 |   95.65 |   98.11 |                   
 ...(auth)/prijava |   96.96 |       90 |      80 |     100 |                   
  actions.ts       |      95 |    85.71 |      50 |     100 | 13                
  page.tsx         |     100 |     87.5 |     100 |     100 | 16                
 src/app/iskljucen |      75 |      100 |      50 |   71.42 |                   
  page.tsx         |      75 |      100 |      50 |   71.42 | 10-11             
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/auth      |   98.58 |    95.09 |     100 |     100 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  ...n-throttle.ts |   94.44 |       90 |     100 |     100 | 24                
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |     100 |     93.1 |     100 |     100 | 30,47             
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 563               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 97.54% ( 477/489 )
Branches     : 95.3% ( 325/341 )
Functions    : 95.65% ( 110/115 )
Lines        : 98.11% ( 416/424 )
================================================================================
EXIT 0
```
