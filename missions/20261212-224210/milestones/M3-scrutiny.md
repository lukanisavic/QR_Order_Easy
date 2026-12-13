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
