# M3 Scrutiny, pass 2: Superadmin panel

Reviewed by: scrutiny validator (read-only). HEAD 500ec96 (F020, F127, F021-F026 plus follow-ups F128-F131). Four parallel reviewers, one per follow-up feature, plus my own verification of AS-048, AS-037/038 and the command runs.
Overall verdict: **CONDITIONAL PASS**. There are no blockers. AS-048 is INCONCLUSIVE: the QR-code clause cannot be tested until a guest route exists (M5, already noted in F040/F088). Several major test-quality issues are recorded below.

## Assertion results

| Assertion | Result | Severity | Reason |
|---|---|---|---|
| AS-037 | PASS | minor | All 12 admin, panel and osoblje pages are wrapped in PageGuard, which awaits requireRole before rendering anything (src/lib/auth). The e2e test (tests/e2e/AS-037.spec.ts) reads the raw HTML with redirects disabled and checks the status, as owner and as staff, on all 3 admin pages. It has a positive superadmin control (lozinka page contains the venue name). There is no positive control for the /admin and /admin/lokali/novi markers. The unit test AS-037-page-guards.test.ts only regex-matches the source code. |
| AS-038 | PASS | major (test) | Staff is redirected away from every /panel/* page, because guardRedirect only lets in the role whose home matches the area. The e2e loops for staff on /panel/* (AS-037.spec.ts:96-99) and for disabled or pending owners (:107-109) never assert the HTTP status, so a 500 page with no markers would pass. There is no positive control for PANEL_MARKERS, and disabled or pending owners only hit 3 of the 7 panel paths. |
| AS-169 | PASS | major (check script) | Lint, typecheck, 409/409 unit tests and next build all exit 0, with 0 warnings in the build output (below). scripts/check-prerender-warnings.mjs now fails on port in use, an early exit, any 5xx and setup errors, and it kills the process tree. But hit() never reads the response body, and PATTERN only matches prerender wording. An error thrown inside a Suspense boundary after a 200 header (exactly the streamed case) goes undetected. The port probe only checks 127.0.0.1, not ::1. |
| AS-030 | PASS | minor | Unchanged since pass 1. |
| AS-041 | PASS | minor | Unchanged. Listing and search on the server are planned in F132 (M9). |
| AS-042 | PASS | - | Unchanged. |
| AS-056 | PASS | minor | Unchanged. The JS-only search and the đ/whitespace gaps are planned in F132. |
| AS-043 | PASS | - | Unchanged. |
| AS-044 | PASS | minor | Unchanged. |
| AS-045 | PASS | - | RLS now gates on venue status (20261213130000_rls_venue_status.sql, from M2 work). The AS-048 e2e test confirms that a disabled owner's own JWT reads 0 rows. |
| AS-046 | PASS | major (test) | The patch only writes status and paid_until, and the e2e test checks that data survives. Transitions are restricted by ALLOWED_FROM (src/lib/admin/venue-plan.ts:39-43), which is also passed as the DB race guard `.in("status", from)` (src/app/admin/lokali/[id]/actions.ts:52). A 0-row update returns notChangeable. But the "stateful fake DB" in tests/unit/AS-049-plan-state-machine.test.ts:14-17 re-implements the guard using the list the code itself passes, and the action mock ignores the `.in()` arguments (AS-049-plan-action.test.ts:13). Removing or changing the real `.in("status", ...)` filter in actions.ts would pass every test, and the stale-tab protection has never been exercised against Postgres. |
| AS-048 | **INCONCLUSIVE** | major | Owner half proven: tests/e2e/AS-048.spec.ts uses the owner's own JWT (publishable key), checks the seed baseline is 1/1/token, shows the disabled state blocks with /iskljucen and 0 RLS rows, and shows that after re-enable the badge reads "Proba" and the same rows and the same table token come back. A wrong status, or venue_is_live() still false, would fail the test. Not proven: (a) "existing printed QR codes work". No guest/token route exists in src/app, and the test only checks the token string is unchanged. Deferred to F040/F088 (orchestrator notes already exist). (b) The UI check after re-enable (:81-83) is vacuous. `toHaveURL(/\/panel/)` and `not.toHaveURL(/iskljucen/)` both pass right after goto, before a streamed client redirect could land, so a guard that still sent the owner to /iskljucen would not be caught. (c) `.data ?? []` (:50-52) turns query errors into "0 rows", so the disabled-state check can pass because of an error rather than RLS. |
| AS-049 | PASS | minor | markPaid is allowed only from trial or active. Past dates are rejected against "today" in Europe/Podgorica (Intl, DST-safe), and impossible dates are rejected. Re-enable returns active only if paid_until >= today, otherwise trial. The card shows the badge and date (e2e AS-046.spec.ts). There is no AS-049 e2e test for disable from active, enable back to active, a server-side past-date rejection, or the missing button on disabled cards. There is no summer-time boundary unit test. When markPaid fails with notChangeable the dialog stays open (venue-plan-actions.tsx:49-51). |
| AS-050 | PASS | minor | Unchanged since pass 1. |
| AS-040 | PASS | major (platform limit) | Password is set, then sessions are revoked through private SECURITY DEFINER function (search_path '', execute revoked from public/anon/authenticated, service_role only) deleting auth.sessions. The target is only role=owner of that venue. The e2e test shows the old refresh token fails, admin getUser(oldAccess) fails, and the old password shows the exact invalid-credentials alert after waiting for the response. However, an already-issued access JWT is still accepted by PostgREST/RLS and by middleware getClaims() until it expires (about 1h). Only getUser-based server guards reject it. If revoke fails after setPassword succeeds, the admin sees a generic error even though the password did change (it is logged to Sentry, and retrying is idempotent). The unit tests only assert mock call arguments and do not check call order. |
| AS-053 | PASS | minor | Unchanged. Planned in F132. |

## Other findings

- minor: The admin form validates the date before the superadmin check (venue-plan.ts:62-65), so a non-superadmin gets invalidDate instead of forbidden. No data leaks.
- minor: Re-enabling to trial keeps an old, possibly expired trial_ends_at. "active" never lapses after paid_until. Nothing enforces trial expiry yet. These are product gaps for later milestones (F066 trial banner and similar).
- minor: The /dev/sentry-test and /dev/tema routes are in the production build route table. Check that they are gated in production.
- minor: AS-048 and AS-037 test cleanup ignores insert and delete errors.

## Recommended follow-up features

1. **Tighten the AS-048 and AS-038 e2e assertions (major).** In tests/e2e/AS-048.spec.ts, after re-enable, assert positive panel content (a heading or nav element unique to /panel) and use `page.waitForURL` with a settle check, or fetch /panel with redirects disabled and assert status 200 plus the panel marker. In reads(), assert `error` is null for every query, so "0 rows while disabled" can't come from a failed query. Add a second case: re-enable with a future paid_until must give the "Aktivan (plaćen)" badge, and staff access must work again. In tests/e2e/AS-037.spec.ts, assert the HTTP status (200 with the redirect marker, or 3xx) on every request in the staff /panel/* loop and the disabled/pending loop. Add positive controls (an owner on /panel/proizvodi contains PANEL_MARKERS; a superadmin on /admin and /admin/lokali/novi contains the admin markers). Cover all 7 panel paths for disabled and pending owners.

2. **Real-DB test of the plan state machine (major).** Add an integration or e2e test against Postgres that exercises the real server action. Cases: a stale-tab enable on an already-active venue keeps it active; markPaid and disable on a venue already disabled return notChangeable and leave the DB untouched; enable with an expired paid_until gives trial and with a future one gives active; a past paid_until is rejected by the server. Replace the fake-DB guard in the unit tests with one that applies a fixed, test-owned transition table, independent of the ALLOWED_FROM the code passes, and make the action mock record and assert the `.in()` column and values. Add a summer-time boundary unit test (for example 2026-07-13T22:30Z counts as the next day). Close the paid dialog, or show the error, on notChangeable.

3. **Prerender/streaming check catches streamed errors (major).** In scripts/check-prerender-warnings.mjs, read the response body of every hit. Fail if the body contains the Next error-boundary markers or the dev-server output shows `⨯`/`Error:` lines during the run. Probe both 127.0.0.1 and ::1 for port in use. Add SIGINT/SIGTERM cleanup.

4. **Revoked sessions rejected at the data layer (major, security).** Either add an RLS helper that requires `auth.jwt()->>'session_id'` to exist in auth.sessions, used by owner, staff and admin write policies, or lower the JWT expiry and document the remaining window. Make the middleware use getUser (or a session-existence check) for /panel, /osoblje and /admin. Add an e2e step: after an admin reset, a PostgREST write with the owner's old access token fails. Give the "password changed, session revoke failed" case its own error message, and assert in unit tests that the revoke call happens after setPassword.

## Command output

### npm run lint (exit 0)
```

> qr-order-easy@0.1.0 lint
> eslint .

exit 0
```

### npm run typecheck (exit 0)
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

exit 0
```

### npm test (exit 0)
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  63 passed (63)
      Tests  409 passed (409)
   Start at  17:38:17
   Duration  190.00s (tests 65%, environment 22%, setup 7%, import 4%, worker 1%)

    Isolate  63 workers spawned · ~760ms startup each (spawn + environment, per file)
             at least ~47.10s faster with isolate: false — reuses workers across files instead of one per file

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.54 |       93 |   92.48 |   95.95 |                   
 ...th)/na-cekanju |   92.85 |      100 |   66.66 |    90.9 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.34 |       90 |      80 |   97.14 |                   
  actions.ts       |   96.55 |    85.71 |   83.33 |     100 | 25                
  content.tsx      |     100 |     87.5 |     100 |     100 | 11                
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 src/app/admin     |   88.88 |      100 |      75 |   88.88 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...in/lokali/[id] |   94.11 |      100 |     100 |   94.11 |                   
  actions.ts       |   94.11 |      100 |     100 |   94.11 | 66-67             
 ...i/[id]/lozinka |   78.26 |    66.66 |   78.57 |   81.96 |                   
  actions.ts       |   94.73 |    66.66 |     100 |     100 | 20,34             
  loading.tsx      |       0 |      100 |       0 |       0 | 4                 
  page.tsx         |       0 |        0 |       0 |       0 | 8-29              
  ...word-form.tsx |     100 |    94.73 |     100 |     100 | 49                
 ...in/lokali/novi |   86.66 |    81.81 |   77.77 |   89.28 |                   
  actions.ts       |     100 |       60 |     100 |     100 | 14-17             
  ...enue-form.tsx |   91.66 |     91.3 |     100 |     100 | 28,58             
  page.tsx         |       0 |      100 |       0 |       0 | 7-16              
 src/app/iskljucen |   66.66 |      100 |   33.33 |    62.5 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/app/osoblje   |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 src/app/panel     |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 ...mponents/admin |     100 |    89.23 |     100 |     100 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  venue-card.tsx   |     100 |    92.85 |     100 |     100 | 42                
  ...s-section.tsx |     100 |       80 |     100 |     100 | 37,49-63,91       
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/admin     |     100 |    98.05 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   98.78 |    95.31 |     100 |    99.5 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 563               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.54% ( 836/875 )
Branches     : 93% ( 572/615 )
Functions    : 92.48% ( 197/213 )
Lines        : 95.95% ( 736/767 )
================================================================================
exit 0
```

### npm run build (exit 0)
```

> qr-order-easy@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local, .env
✓ Running next.config.ts took 429ms
- Cache Components enabled
- Partial Prefetching enabled
- Experiments (use with caution):
  · clientTraceMetadata

  Creating an optimized production build ...
✓ Compiled successfully in 1097ms
  Running next.config.js provided runAfterProductionCompile ...
✓ Completed runAfterProductionCompile in 19ms
  Running TypeScript ...
  Finished TypeScript in 3.4s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/24) ...
  Generating static pages using 7 workers (6/24) 
  Generating static pages using 7 workers (12/24) 
  Generating static pages using 7 workers (18/24) 
✓ Generating static pages using 7 workers (24/24) in 528ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ƒ /admin
├ ƒ /admin/lokali
├   /admin/lokali/[id]/lozinka
│ └ ◐ /admin/lokali/[id]/lozinka
├ ƒ /admin/lokali/novi
├ ○ /api/version
├ ƒ /dev/sentry-test
├ ƒ /dev/tema
├ ƒ /iskljucen
├ ƒ /na-cekanju
├ ƒ /nalog
├ ƒ /osoblje
├ ƒ /panel
├ ƒ /panel/kategorije
├ ƒ /panel/podesavanja
├ ƒ /panel/proizvodi
├ ƒ /panel/statistika
├ ƒ /panel/stolovi
├ ƒ /panel/zaposleni
├ ƒ /prijava
└ ƒ /registracija


ƒ Proxy (Middleware)

○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
ƒ  (Dynamic)            server-rendered on demand

exit 0
```

---

# Pass 1 (history)

# M3 Scrutiny: Superadmin panel

Reviewed by: scrutiny validator (read-only). Commits cf181c7..83da7b4 (F020, F127, F021-F026).
Overall verdict: **FAIL**. There is 1 blocker (AS-048). Everything else passes, but several major issues are recorded below.

## Assertion results

| Assertion | Result | Severity | Reason |
|---|---|---|---|
| AS-037 | PASS | major (tests) | Every admin page and data section calls requireRole("admin"), and all 4 admin server actions check isSuperadmin on the server, with RLS behind that. The unit test only covers the layout guard against a mocked Supabase. No e2e test opens /admin/lokali/novi or /admin/lokali/[id]/lozinka as an owner or staff user. |
| AS-169 | PASS | major (check script) | I re-ran build, lint, typecheck and check-prerender-warnings: all exit 0, and the build log has 0 warnings. But the warning script can falsely pass: 5xx counts as ready, a port already in use is not detected, it only sends anonymous requests, and it waits a fixed 3 s. It also left `next dev` running on :3187 after it exited (seen on Windows; I killed PID 7212). |
| AS-030 | PASS | minor | The login flow is unchanged under the Suspense wrapper. The unit tests import PrijavaContent, so a broken page.tsx wrapper would not be caught. |
| AS-041 | PASS | minor | The cards show name, status badge and trial date (or "nema probe"), checked in unit and e2e tests. The query has no paging, so the list silently stops at the 1000-row PostgREST default. |
| AS-042 | PASS | - | Pending venues are in their own section with a count, ring, badge and flag. Unit and e2e tests cover this. |
| AS-056 | PASS | minor | Search ignores case and most diacritics, but runs in JS only over the fetched rows (1000 cap). "d" does not match đ, and internal double spaces break matching. |
| AS-043 | PASS | - | Approve does `.eq("status","pending")` and detects a 0-row update. The e2e test logs in as the approved owner and reaches /panel. |
| AS-044 | PASS | minor | trial_ends_at is set on the server to now + 30x24h. The unit test uses a hard-coded expected date, and the e2e test checks the real DB (29.9-30.1 days). The end is an exact UTC timestamp, not end of day in Europe/Podgorica (shifts 1h across DST). |
| AS-045 | PASS | major (defence in depth) | The e2e test shows a rejected owner is sent to /na-cekanju. But RLS on venues, categories, products and tables only checks app_venue_id(), not venue status. A rejected or pending owner with a session can read and write their venue's rows directly through PostgREST. Only the page guard stops them. |
| AS-046 | PASS | - | Disable changes only venues.status; foreign keys cascade only on delete. The e2e test checks the category and table token before and after. |
| AS-048 | **FAIL** | **blocker** | The assertion is that menu, tables and existing QR codes *work* after re-enabling. The e2e test (tests/e2e/AS-046.spec.ts:52-57) only reads rows back with the service-role client, which bypasses RLS and every guard. It never logs in as the owner after re-enabling and never resolves a QR token, so it proves the data still exists, not that the venue works. A regression in which re-enabling leaves the venue unusable (wrong status, RLS venue_is_live() false, or the guard still sending the owner to /iskljucen) would pass this test. The guest QR route does not exist until F040 (M5). |
| AS-049 | PASS | major | Mark-paid writes status=active plus paid_until, and the e2e test checks the "Aktivan (plaćen)" badge and date. Problems: (a) mark-paid on a *disabled* venue silently re-enables it, because the button is shown on disabled cards and the guard allows disabled→active; (b) re-enabling picks "active" whenever paid_until is non-null, even if that date is in the past; (c) past paid_until dates are accepted. Unit tests assert the exact patch object, so they repeat the implementation. |
| AS-050 | PASS | minor | The superadmin check comes before the service-role client. The create flow reuses registerOwner with its rollback and creates the venue as trial with +30 days. The e2e test logs in as the new owner and reaches /panel. The trial branch in register-owner.ts:63 has no unit test, and the action test only checks the date with expect.any(String). |
| AS-040 | PASS | major (security) | Only role=owner for that venue_id is targeted, the superadmin check runs on the server first, and the e2e test shows the new password works and the old one is rejected. But the owner's existing sessions are not revoked after an admin reset, unlike self-service change-password. In the e2e test, the old-password check uses getByRole("alert").first() and not.toHaveURL, which can falsely pass. |
| AS-053 | PASS | minor | The window runs from now to the end of day +7 in Europe/Podgorica, includes only status trial (plus active with paid_until, per decision #14), and is sorted. Tests use literal timestamps. It fetches all venues with no DB filter (1000 cap), and no test covers the hour where the UTC and Podgorica dates differ. |

## Other findings (no assertion failure)

- major — F127: The /admin, /panel and /osoblje layout guards and the /na-cekanju and /iskljucen guards now run inside `<Suspense fallback={null}>`. A wrong-role or disabled user gets HTTP 200 and a client-side redirect instead of 307, and page segments can stream before the redirect. panel and osoblje pages have no page-level guard. They are stubs today, but M4 pages with data will leak unless each one checks the role itself. No test checks the status code or the HTML body for a wrong-role user.
- minor — F022: After a `notPending` result the admin pages are not revalidated, so the stale card stays. Generic DB errors go to Sentry without the error details.
- minor — F023: The `.in(status, CHANGEABLE)` race guard is the same for every change, so enable on an already-active venue (from a stale tab) can downgrade it to trial.
- minor — F020: The create-superadmin username regex allows `-` and up to 32 characters, but the DB allows `^[a-z0-9._]{3,30}$`. That input only shows "generic". The rollback ignores the result of deleteUser.
- minor — F024: revalidatePath("/admin/lokali") has no direct page. The admin path has no test for a duplicate email. The form clears its fields after a field error.
- minor — Paid and disabled cards still show the old "Proba ističe" date.

## Recommended follow-up features

1. **AS-048 behavioural proof (blocker).** Extend tests/e2e/AS-046.spec.ts, or add a new spec, so that after disable and then enable, the owner logs in through the UI and lands on /panel (not /iskljucen), and, using a user JWT (not the service-role key), can read the venue's categories, products and tables through RLS. Also assert that during the disabled state the same owner is sent to /iskljucen and the RLS reads return nothing or are blocked where venue_is_live() applies. Add a matching item to the M5 guest-menu work (F040/F088) that resolves the original table token through the guest route before disable, during disable and after re-enable, and expects the same menu. Re-mark AS-048 only when both parts exist.

2. **Plan-change state machine hardening (F023 follow-up).** Restrict changes by source status: disable only from trial or active, enable only from disabled, mark-paid only from trial or active (or make mark-paid on a disabled venue an explicit, confirmed re-enable). Re-enabling must compare paid_until against today in Europe/Podgorica: return "active" only if paid_until >= today, otherwise "trial" (or disabled with a message). Reject paid_until dates in the past. Add behaviour tests for: disabled + markPaid, enable with an expired paid_until, enable on an already-active venue from a stale tab, and markPaid with a past date. Each test should check the resulting DB status, not the patch object.

3. **Revoke owner sessions on admin password reset (F025 follow-up).** After a successful auth.admin.updateUserById, sign out all of the owner's sessions using the admin API (the same behaviour as self-service change-password). Add an e2e test in which an owner session opened before the reset is rejected on the next authenticated request. Tighten the old-password assertion in AS-040.spec.ts to match the specific invalid-credentials alert text and to wait for the login response.

4. **Status-aware RLS for non-live venues (security).** Change the venues, categories, products and tables policies, at least for INSERT/UPDATE/DELETE, so owner and staff access also requires the venue to be live (trial or active), using private.venue_is_live() or an equivalent. A pending, rejected or disabled owner should not be able to change venue data through PostgREST with their own token. Add RLS tests in the existing RLS suite for pending, rejected and disabled owners that try select, insert, update and delete on each table.

5. **Streamed-guard leak test and per-page guards (F127 follow-up).** Add an e2e test that logs in as owner and as staff, requests /admin, /admin/lokali/novi and /admin/lokali/<id>/lozinka, and asserts the response HTML contains no admin markers or venue names. Logged in as a disabled or pending owner, request /panel and assert no panel content appears. Require (with a lint rule or a checklist item in the M4 feature specs) that every data-loading page under /panel and /osoblje calls requireRole itself. Harden scripts/check-prerender-warnings.mjs: fail on port in use, on a dev-server exit before ready, and on any 5xx; include logged-in requests; also scan the `next build` output; await process-tree cleanup so `next dev` is not left running.

6. **Server-side venue listing and search (F021/F026 follow-up).** Move filtering to the database: name search with ilike plus unaccent (with đ→d/dj handling and collapsed whitespace), paging, and a DB-side window filter for the trial-expiring list with an explicit order. Alternatively, show a visible warning when the returned row count reaches the limit. Add tests for the UTC/Podgorica midnight boundary and for a query that matches "duro" to "Đuro".

## Full command output

### npm run lint (exit 0)
```

> qr-order-easy@0.1.0 lint
> eslint .

```

### npm run typecheck (exit 0)
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

```

### npm run build (exit 0)
```

> qr-order-easy@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local, .env
✓ Running next.config.ts took 566ms
- Cache Components enabled
- Partial Prefetching enabled
- Experiments (use with caution):
  · clientTraceMetadata

  Creating an optimized production build ...
✓ Compiled successfully in 1507ms
  Running next.config.js provided runAfterProductionCompile ...
✓ Completed runAfterProductionCompile in 25ms
  Running TypeScript ...
  Finished TypeScript in 4.4s ...
  Collecting page data using 7 workers ...
  Generating static pages using 7 workers (0/24) ...
  Generating static pages using 7 workers (6/24) 
  Generating static pages using 7 workers (12/24) 
  Generating static pages using 7 workers (18/24) 
✓ Generating static pages using 7 workers (24/24) in 685ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ƒ /admin
├ ƒ /admin/lokali
├   /admin/lokali/[id]/lozinka
│ └ ◐ /admin/lokali/[id]/lozinka
├ ƒ /admin/lokali/novi
├ ○ /api/version
├ ƒ /dev/sentry-test
├ ƒ /dev/tema
├ ƒ /iskljucen
├ ƒ /na-cekanju
├ ƒ /nalog
├ ƒ /osoblje
├ ƒ /panel
├ ƒ /panel/kategorije
├ ƒ /panel/podesavanja
├ ƒ /panel/proizvodi
├ ƒ /panel/statistika
├ ƒ /panel/stolovi
├ ƒ /panel/zaposleni
├ ƒ /prijava
└ ƒ /registracija


ƒ Proxy (Middleware)

○  (Static)             prerendered as static content
◐  (Partial Prerender)  prerendered as static HTML with dynamic server-streamed content
ƒ  (Dynamic)            server-rendered on demand

```

### node scripts/check-prerender-warnings.mjs (exit 0; left next dev running on :3187, killed by validator)
```
(node:2476) [DEP0190] DeprecationWarning: Passing args to a child process with shell option true can lead to security vulnerabilities, as the arguments are not escaped, only concatenated.
(Use `node --trace-deprecation ...` to show where the warning was created)
No prerender warnings.
```

### npm test (exit 0)
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  60 passed (60)
      Tests  383 passed (383)
   Start at  16:34:02
   Duration  235.51s (tests 67%, environment 20%, setup 7%, import 4%, worker 1%)

    Isolate  60 workers spawned · ~909ms startup each (spawn + environment, per file)
             at least ~53.64s faster with isolate: false — reuses workers across files instead of one per file

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.45 |    92.86 |    93.2 |   95.87 |                   
 ...th)/na-cekanju |   92.85 |      100 |   66.66 |    90.9 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.34 |       90 |      80 |   97.14 |                   
  actions.ts       |   96.55 |    85.71 |   83.33 |     100 | 25                
  content.tsx      |     100 |     87.5 |     100 |     100 | 11                
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 src/app/admin     |   85.71 |      100 |   66.66 |   85.71 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...in/lokali/[id] |   94.11 |      100 |     100 |   94.11 |                   
  actions.ts       |   94.11 |      100 |     100 |   94.11 | 66-67             
 ...i/[id]/lozinka |   77.61 |    66.66 |   83.33 |   81.35 |                   
  actions.ts       |   94.11 |    66.66 |     100 |     100 | 20,30             
  loading.tsx      |       0 |      100 |       0 |       0 | 4                 
  page.tsx         |       0 |        0 |       0 |       0 | 8-22              
  ...word-form.tsx |     100 |    94.73 |     100 |     100 | 49                
 ...in/lokali/novi |   86.66 |    81.81 |    87.5 |   89.28 |                   
  actions.ts       |     100 |       60 |     100 |     100 | 14-17             
  ...enue-form.tsx |   91.66 |     91.3 |     100 |     100 | 28,58             
  page.tsx         |       0 |      100 |       0 |       0 | 7-9               
 src/app/iskljucen |   66.66 |      100 |   33.33 |    62.5 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/app/osoblje   |      80 |      100 |   66.66 |      80 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 src/app/panel     |      80 |      100 |   66.66 |      80 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 ...mponents/admin |     100 |    88.88 |     100 |     100 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  venue-card.tsx   |     100 |    92.85 |     100 |     100 | 42                
  ...s-section.tsx |     100 |       80 |     100 |     100 | 37,49-63,91       
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/admin     |     100 |    97.84 |     100 |     100 |                   
  ...r-password.ts |     100 |       95 |     100 |     100 | 37                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   98.78 |    95.31 |     100 |    99.5 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 563               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.45% ( 819/858 )
Branches     : 92.86% ( 560/603 )
Functions    : 93.2% ( 192/206 )
Lines        : 95.87% ( 721/752 )
================================================================================
```
