# M2 — Scrutiny report (Baza i autentikacija), third pass

_Validator: scrutiny (adversarial, read-only). Date: 2026-12-13. HEAD: 69c137e (after F121–F123)._
_Earlier reports are in git history: pass 2 is `git show 69c137e:missions/20261212-224210/milestones/M2-scrutiny.md`._
_Method: independent reviewers for F121 (AS-058), F122 (AS-039/029/045) and F123 (AS-024/025/032). They got only the assertion text and the file list. I re-checked the key reviewer claims by hand (migrations 110000/120000/130000/150000/160000, `ci-rls-mutation.sh`, `AS-029-rls-venue-status.test.ts`, `AS-058-rls-isolation-gaps.test.ts`, throttle code and tests). I ran the full suite locally against the hosted DB._

## Verdict: FAIL — 3 assertions FAIL (major, test-insufficiency; behaviour currently met), 0 blockers on behaviour

Locally: lint exit 0, typecheck exit 0, `npm test` exit 0 (43 files, 293/293, lines 97.96%, branches 95.4%). I did not check CI runs myself (private repo; `gh` is not installed; `.env` not read). The run log says F121–F123 CI runs are green.

What is now closed:
- AS-058 is closed properly. The move tests are stopped by the RLS WITH CHECK alone, and CI proves it by mutation.
- The disabled-venue `profiles_select` leak is closed.
- `rowCounts` requires `error === null`.
- Every non-live write is followed by a full admin snapshot comparison, including `orders.delete` and the staff `orders.update`.
- Registration rollback reports returned `{error}`.
- 23505 is mapped to `usernameTaken` only for `profiles_username_key`.
- Registration is throttled and fails closed.
- The login throttle is shared in Postgres.

What still fails is the same class of problem as pass 2: the non-live matrix test contains a probe that can never succeed for a reason other than RLS. So removing `venue_is_live` from `orders_insert` (a real behaviour change) leaves every test green.

## Per-assertion results

| AS | Result | Severity | Reason |
|---|---|---|---|
| AS-024 | PASS | — | The form has exactly 4 fields (`registracija/register-form.tsx:12-15`), the action reads 4 (`registracija/actions.ts:14-19`), and the e2e asserts 4 inputs. Rollback `{error}` and the throttle are both tested (mocks return `{error}`; fail-closed outage test). |
| AS-025 | PASS | minor | Pre-check, then 23505 is mapped only when the message contains `profiles_username_key` (matches the auto-name of the inline `unique` at `20261213090000:21`). A `profiles_pkey` 23505 becomes generic + Sentry and is tested. The constraint-name match is tested only with a hand-written message string. |
| AS-026 | PASS | — | Unchanged since pass 2 (GoTrue `code` only; live test). |
| AS-027 | PASS | minor | Unchanged since pass 2. |
| AS-028 | PASS | — | Unchanged since pass 2. |
| AS-029 | FAIL | major | The behaviour is met (RLS + `requireRole` → `/na-cekanju`; unit + e2e). The test is insufficient: the shared non-live matrix (`AS-029-rls-venue-status.test.ts:154`) checks `orders.insert` with `insertDenied` = "any error". With the policy intact, the insert fails with **23505**, not 42501. The trigger `orders_before_insert` (`20261213110000:53-61`, not SECURITY DEFINER) computes `max(daily_number)` under RLS, sees no rows, assigns 1, and collides with the admin-seeded order. So removing `venue_is_live` from `orders_insert` still yields an error and the test stays green. In production, a non-live owner on a day with no orders would then insert successfully. Same root cause as AS-039. |
| AS-030 | PASS | — | Unchanged; the throttle is applied before lookup, keyed identically for existing and unknown users. |
| AS-031 | PASS | — | Unchanged. |
| AS-032 | PASS | minor | The same `invalidCredentials` for unknown user and wrong password. The throttle decision comes before user lookup, so `tooManyAttempts` reveals nothing about existence. Every `invalidCredentials` is recorded. The misleading bcrypt comment is fixed (`login.ts:40`). The timing difference (2 extra admin calls for a known username) remains and is now documented. Throttle weaknesses are listed under "Other findings" (not an assertion failure). |
| AS-034 | PASS | — | Unchanged. |
| AS-035 | PASS | major (fragile) | Unchanged from pass 2; cookie replay is still untested (scheduled in F124/M9). |
| AS-036 | PASS | — | Unchanged. |
| AS-037 | PASS | — | Unchanged. |
| AS-038 | PASS | minor | Unchanged (layout-only gate). |
| AS-039 | FAIL | major | **Behaviour met:**<br>- `profiles_select` now ANDs `venue_is_live()` into the owner branch (`20261213150000:4-7`). The test asserts the disabled owner sees only their own profile row.<br>- The app gate goes to `/iskljucen` (unit + e2e).<br>**Tests insufficient:**<br>(1) The `orders.insert` probe is masked by the 23505 daily_number collision (see AS-029). `orders_insert` is the one policy where removing `venue_is_live` changes real behaviour, yet no test fails.<br>(2) Two probes are always rejected by triggers whatever the policy says: owner `orders.update({note})` by `orders_guard` (`20261213120000:159-171`), and staff `products.update({name})` by `products_guard` (`:113-126`). Policy coverage is rescued by other probes (staff status update; owner name update), but the probes as written test nothing.<br>(3) `denied()`/`insertDenied()` accept any error (`:92-93`).<br>(4) The CI mutation script mutates only `profiles_select` (`ci-rls-mutation.sh:75`) and runs only the disabled case.<br>(5) There is no positive control for the write matrix on an active venue: only one write (`categories.update`) is shown to succeed (`:120`). |
| AS-045 (partial) | FAIL | major | Same test and same masking as AS-039/AS-029, for the `rejected` status. The gate behaviour is met (`/na-cekanju`, e2e). |
| AS-057 | PASS | minor | Unchanged; some `data ?? []` reads remain (F124). |
| AS-058 | PASS | — | Closed:<br>- The move tests (`AS-058-rls-isolation-gaps.test.ts:124-147`) use rows with no dependents, so the FK cannot stop them.<br>- The product move uses B's own category, which satisfies the composite FK.<br>- They send no RETURNING, so the SELECT policy cannot mask the result, and they assert `42501`.<br>- Each re-reads through admin and has a positive control.<br>- `ci-rls-mutation.sh` loosens `<table>_select`, expects a pass, sets WITH CHECK `(true)`, expects a fail, then restores and expects a pass. It runs for `categories_update`, `tables_update` and `products_update` (×2 tests).<br>- The script refuses a non-local DB_URL, its restore SQL matches migrations 130000/150000 exactly, the step is in the `verify` job, and it exits non-zero on any miss.<br>Minor: `run()` treats any test failure (e.g. a `beforeAll` network error) as a "kill". |
| AS-059 | PASS | minor | Unchanged. |
| AS-060 | INCONCLUSIVE | — | No guest path yet; deferred to M5 (F047) by orchestrator decision. |
| AS-061 | INCONCLUSIVE | — | Deferred to M5 (F050). |
| AS-062 | PASS | minor | Unchanged. |
| AS-081 | PASS | — | Unchanged. |
| AS-161 | PASS | minor | Unchanged (revokeOthers-failure message is in F124). |
| AS-162 | PASS | — | Unchanged. |
| AS-163 | PASS | — | Unchanged. |

**Count:** FAIL 3 (AS-029, AS-039, AS-045; all major, all the same single test defect), INCONCLUSIVE 2 (deferred by decision), PASS 21 (AS-035 still fragile, already scheduled in F124).

Note on the F122 reviewer's claim that "15 of 26 policies are unprotected". I checked it and narrowed it. For the update/delete policies on categories, products, tables, orders and service_requests, and for the 4 `order_items` policies, removing `venue_is_live` from that **single** policy does **not** change behaviour: the table's SELECT policy (or `orders_select` inside the `exists()` subquery) always applies and still contains `venue_is_live`. A test cannot be expected to catch a change that has no behavioural effect. If both policies were weakened together, the admin snapshot comparison would catch it. I did not count these as failures. `orders_insert` is different: there the masking comes from test data (a same-day order), not from another policy, so the defect is real.

## Other findings (not tied to a failed assertion)

- **major — check-then-record race in both throttles.** `prijava/actions.ts:31` checks the limit and line 37 records the attempt only after `signInWithPassword` returns; `registracija/actions.ts:26-27` makes two separate calls. N parallel requests all pass the check, so the pair/IP/key limits can be bypassed by bursting. Fix: one atomic SQL function that inserts first and returns whether the caller is over the limit.
- **major — a known username can still be locked out for everyone.** `maxKey: 100` per identifier (`login-throttle.ts:11`) applies across all IPs. It is checked before `signIn`, so the correct password does not help, and `auth_throttle_clear` removes only the pair rows. The cost is about 10 IPs × 10 attempts per 15 minutes. Full IPv6 addresses are the key (`client-ip.ts`), so one /64 host can do it alone (it can also bypass the pair and IP limits). This is cheaper than the orchestrator's goal ("ne može se lako zaključati").
- **minor — throttle SQL semantics are only partly tested live.** `AS-032-login-throttle.test.ts` exercises only the pair counter, case and whitespace, clear, and anon access. These changes would pass:
  - removing or breaking the per-IP or per-key counter;
  - a wrong window or expiry;
  - cleanup that never runs or deletes fresh rows;
  - `clear` deleting key-wide or IP-wide rows;
  - granting execute back to `authenticated`, or `clear` to anon (only anon `record`/`blocked` are checked, and any error counts).

  `AS-030-login-action.test.ts` re-implements the counting in JS inside the RPC mock. `test_AS_024_registration_throttled_per_ip_and_per_email` tests only the pair counter, despite its name.
- **minor — the registration throttle records every attempt, validation failures included.** 5 typos per hour lock out a legitimate IP+email. A victim's email can be blocked from registering with 10 attempts (`maxKey 10`). E2E/CI registrations from one IP share `maxIp: 20/h` (flake risk on repeated local runs against the hosted DB; CI uses a fresh stack, so it is unaffected).
- **minor — IP trust assumes Vercel overwrites `x-forwarded-for`.** That is true on Vercel, but every per-IP limit becomes worthless behind another proxy or host. Prefer `x-vercel-forwarded-for` and document the assumption.
- **minor — username and email are separate throttle keys** for the same account (double budget).
- **minor — cleanup `delete ... where created_at < now() - 1 day` has no index on `created_at` alone.**
- **minor (latent bug, relevant to M5) — `orders_before_insert` computes `max(daily_number)` under the caller's RLS** (not SECURITY DEFINER). Any inserter that cannot see all of the venue's orders for the day (a guest via a non-definer path, or a future role) gets a colliding `daily_number` and a 23505. The guest-order RPC in M5 must be SECURITY DEFINER, or the trigger must be.
- Pass-2 minors still open and scheduled in F124: `getVenueAccess` silent DB errors, layout-only gate tests, `data ?? []` reads, e2e seed error checks.

## Recommended follow-up features

**FU-1 (major; AS-039, AS-029, AS-045) — Make the non-live write matrix probe only RLS.** In `tests/unit/AS-029-rls-venue-status.test.ts`:
- Make the owner `orders.insert` probe unable to fail on anything but RLS. Either seed the admin order on a different `order_day` (e.g. `created_at` yesterday), or assert `error.code === '42501'`.
- Change `denied()`/`insertDenied()` to require either `error.code === '42501'` or `error === null` with 0 rows, and reject any other error code.
- Replace the trigger-blocked probes: owner `orders.update({status})` instead of `{note}`, staff `products.update({is_unavailable})` instead of `{name}`.
- Add a positive control that runs every write probe of the matrix on an active venue and shows each one succeeds (this proves the probes can detect a regression).
- Extend `scripts/ci-rls-mutation.sh` with a mutation of every INSERT policy that contains `venue_is_live` (categories, products, tables, orders, order_items, service_requests) and of `venues_update`. For each, remove `venue_is_live`, expect the pending, rejected and disabled tests to fail, then restore (with restore SQL matching migration 130000 exactly).
- Make `run()` count a "kill" only when the target test itself fails with an assertion error, not on a hook or network error.

Acceptance: the handoff lists each mutation and the test that failed. The CI `verify` job is green.

**FU-2 (major; hardening, can be scheduled before launch, e.g. M9 next to F124) — Atomic, lockout-resistant auth throttle.**
- Replace `auth_throttle_blocked` + `auth_throttle_record` with one SECURITY DEFINER function that inserts the attempt and returns the blocked state atomically (serialise with an advisory lock on scope+key). Call it before `signInWithPassword` and before `registerOwner`, and clear on success.
- Bucket IPv6 addresses by /64 in `clientIp`. Prefer `x-vercel-forwarded-for`.
- Change the per-identifier rule so that it cannot deny a request from an IP that has no failures for that identifier. For example, the key-wide counter adds delay or a CAPTCHA instead of a hard block, or it is skipped for IPs with recent successful logins for the account.
- Record registration attempts only after input validation passes.
- Add live tests for: the per-IP limit, the per-key limit, window expiry (short window), `clear` removing only pair rows, and `authenticated` being unable to execute any of the three functions (assert `42501`/`PGRST202`, not any error).
- Add a concurrency test: 20 parallel failed attempts from one IP+key result in at most `maxPair` signIn calls.

**FU-3 (minor; fold into M5 F047 spec) — The daily_number trigger must not depend on caller RLS.** Make `public.orders_before_insert` SECURITY DEFINER (with `search_path = ''`), or document that all order inserts go through a SECURITY DEFINER RPC. Add a test where a guest or other limited-visibility inserter creates a second order on the same day and gets `daily_number = 2`.

---

## Appendix A/B — local `npm run lint` and `npm run typecheck` (HEAD 69c137e)

```

> qr-order-easy@0.1.0 lint
> eslint .

LINT_EXIT 0

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

TC_EXIT 0
```

## Appendix C — local `npm test` (vitest --coverage, live DB from .env.local)

```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  43 passed (43)
      Tests  293 passed (293)
   Start at  12:12:38
   Duration  189.05s (tests 68%, environment 19%, setup 7%, import 4%, worker 1%)

    Isolate  43 workers spawned · ~979ms startup each (spawn + environment, per file)
             at least ~41.11s faster with isolate: false — reuses workers across files instead of one per file

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.64 |     95.4 |   95.83 |   97.96 |                   
 ...(auth)/prijava |   97.61 |       90 |   88.88 |     100 |                   
  actions.ts       |   96.55 |    85.71 |   83.33 |     100 | 25                
  page.tsx         |     100 |     87.5 |     100 |     100 | 16                
 src/app/iskljucen |      75 |      100 |      50 |   71.42 |                   
  page.tsx         |      75 |      100 |      50 |   71.42 | 10-11             
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/auth      |   98.62 |    95.23 |     100 |   99.44 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |     92.3 |     100 |   97.56 | 47                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 563               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 97.64% ( 497/509 )
Branches     : 95.4% ( 332/348 )
Functions    : 95.83% ( 115/120 )
Lines        : 97.96% ( 433/442 )
================================================================================
TEST_EXIT 0
```
