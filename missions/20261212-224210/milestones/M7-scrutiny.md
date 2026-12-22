# M7 Scrutiny — Zaposleni, statistika, podešavanja i čuvanje podataka

Date: 2026-12-22. Reviewer: scrutiny-validator (read-only). Features: F063–F073, F102, F103, F104.
Method: 14 parallel per-feature reviewers (code + assertions only, no handoffs), plus my own checks of the migrations (daily_stats, retention_cron, admin_platform_stats, venues_guard) and full lint, typecheck and test runs.

**Overall verdict: FAIL.** 3 assertions FAIL (all major, none a blocker), 26 PASS. Lint, typecheck and tests are green: 211 files, 1509 tests, 0 skipped, coverage 95.31% statements / 92.34% branches.

## Assertions

| ID | Verdict | Severity | Reason |
|---|---|---|---|
| AS-033 | PASS | — | login.ts resolves the username to its auth user and signs in. The live test signs staff in with the owner-created username and password, and a wrong password fails. |
| AS-051 | PASS | minor | Admin detail page reads daily_* through superadmin RLS, and the live test runs as a real superadmin. Minor: the negative live test passes on either ok:false or empty. |
| AS-052 | PASS | minor | The SECURITY INVOKER RPC checks is_superadmin, covers all 5 statuses and takes the total from permanent daily_venue_stats. The live test denies owner, staff and anon. Minor: open orders are not in the total, and no test re-reads the total after retention. |
| AS-141 | PASS | minor | pg_cron job `0 2 * * *` exists, and order_items cascade. A live run succeeded on 2026-12-22. Minor: no test checks the cron schedule, so removing the job would stay green. |
| AS-142 | PASS | — | Stats tables have no FK to orders. The live test deletes the order and items and re-reads identical stats. A replayed status does not count twice. |
| AS-143 | PASS | — | Schema takes only username and password, and the synthetic email is auto-confirmed. Only an owner actor can act, and venue_id comes from the session. Covered by the live test. |
| AS-144 | PASS | major | citext unique plus an explicit check. The live test covers another venue, upper case and the owner's own name. Fragile: the race path relies on the constraint name `profiles_username_key` (mock-only test). If the profile insert and the rollback deleteUser both fail, an orphan auth user permanently reserves the name. |
| AS-145 | PASS | — | List is filtered by own venue_id and role=staff, with RLS as backstop. Covered by the live test. |
| AS-146 | PASS | minor | Ownership is checked before updateUserById, so another venue's owner gets notFound. The live test confirms the old password fails. Minor: the reset does not revoke existing sessions. |
| AS-147 | PASS | — | The auth user is deleted and the profile cascades. The live test proves login fails, getUser fails on the old session and RLS returns empty. The owner cannot remove themselves. |
| AS-148 | PASS | — | profiles_select RLS plus the app filter. The live test queries another venue's id and staff id directly and gets nothing back. |
| AS-149 | **FAIL** | major | "Orders today/week/month" comes from daily_venue_stats, which is written only when an order is served or rejected, and bucketed by completion day. Orders received today that are still open are not counted: 5 open orders show "today: 0". A rejected order counts, and an order served after midnight moves to the next day. The live test asserts this behaviour as intended, so no test guards the assertion's plain meaning. |
| AS-150 | PASS | minor | Sorted by quantity with a name tiebreak, limited to 10, period-scoped. Minor: grouping by name_snapshot, so a renamed product splits and two products with the same name merge. |
| AS-151 | PASS | major | served_at is set once. The average is weighted (total seconds / served count) and the unit test proves the weighting. Fragile: every live-test order takes exactly 300 s, so the DB path cannot detect averaging or rounding bugs. `if (none.ok)` silently skips an assertion. |
| AS-152 | PASS | — | Rejected orders add 0 seconds and 0 served, and product rows are written only for served orders. Covered by live tests. |
| AS-153 | PASS | minor | Weekly and monthly charts cover 12 buckets from permanent tables, and the live test seeds data from Oct 2026. Minor: nothing older than 12 buckets can be reached in the UI. |
| AS-154 | **FAIL** | major | The "Današnje porudžbine" card uses the same completed-only counter, so it undercounts today during service (it can show 0 next to "Active: 5"). The live test `toMatchObject({active, serveMinutes})` leaves out `today`, so no test checks that number. The serve-time card does not say it covers today only. |
| AS-155 | PASS | — | Trimmed name of 1–120 characters, enforced in app and DB. Owner-only action plus RLS. The live test proves another venue and staff are blocked. |
| AS-156 | PASS | major | The upload path checks magic bytes, size and folder, and old logos are removed. Fragile: `venues.logo_url` is not covered by venues_guard or any CHECK (verified in 20261213120000_rls_policies.sql:39-50). An owner can PATCH any external URL directly through PostgREST, skipping every file check. That URL then renders as `<img src>` on the guest menu. |
| AS-157 | PASS | minor | Hex is validated in app and DB. The e2e test asserts the computed cart button colour. Minor: header bar and my-orders buttons are not tested, and buildBrandStyle does not re-check the value. |
| AS-158 | PASS | minor | Podgorica calendar-day count, null and non-trial handled. Minor: the e2e regex misses the Serbian singular "preostao je 21 dan", so the test is flaky between 23:00 and 24:00. |
| AS-159 | PASS | minor | Boundary covered by pure-logic tests (7 warns, 8 does not, 0 is the last day). Minor: the banner test for the last day checks only that the banner exists, not the lastDay text. |
| AS-160 | **FAIL** | major | Behaviour is correct today: nothing reads trial_ends_at to block access. But tests cover only owner panel access after expiry. Guest menu, guest order submit, service requests and /osoblje are never exercised with an expired trial. Adding `trial_ends_at > now()` to submit_order, get_guest_menu or RLS, or adding an auto-disable cron, would leave every test green. |
| AS-184 | PASS | minor | Tests count cards per page in the real generated PDF (2×2 grid, 4 per page, 5 tables give 4+1 pages). Minor: page size (A4 vs Letter) and inactive-table exclusion are untested. |
| AS-185 | PASS | — | Tests count image-draw operators per page, 4 then 2. A failed logo load is skipped gracefully. |
| AS-186 | PASS | minor | Four periods with fixed-clock tests (Jan 1 rollover, leap year, DST). Minor: no render test asserts all 4 picker links. |
| AS-187 | PASS | minor | Date is required and past or invalid dates are rejected. The card test shows the date, and the live test proves an owner cannot change paid_until. Minor: rejecting a past date is untested, and pending venues lost the trial line (unconfirmed whether intended). |
| AS-188 | PASS | — | Inclusive today..+7 window in Podgorica time. Tests cover yesterday, today, +7, +8, null and disabled. |

Counts: PASS 26 · FAIL 3 (major) · INCONCLUSIVE 0 · blockers 0.

## Recommended follow-up features

**FU-1 — "Today's orders" counts orders received today (AS-149, AS-154).** The owner's "today / this week / this month" counts and the home-page "Današnje porudžbine" card must include every order created in the period in Europe/Podgorica time, including ones still pending, accepted, preparing or ready. Either add the live count of non-finished orders created in the period to the daily_venue_stats total, or record `orders_count` at insert time bucketed by created_at. Avoid double counting when an order later completes. Decide and document whether rejected orders count. Add live tests: create 2 pending orders today and assert `today === 2` on both loadOwnerStats and loadHomeSummary. Serve an order created at 23:50 at 00:10 and assert which day it counts on. Remove the `if (r.ok)` and `if (own.ok)` guards in the AS-154 and AS-149 live tests so failures surface. Relabel the home serve-time card as "today".

**FU-2 — Regression tests for AS-160 (expired trial does not disable the venue).** Add a live test (vitest, service-role setup) with a trial venue whose trial_ends_at is 5 days in the past. Assert that get_guest_menu returns the menu, submit_order succeeds for an active table, a service request can be created, and a staff session can read and update orders under RLS. Extend the e2e spec after `setTrial(-5)` to load the guest table URL and open /osoblje as staff. Optionally add a check that no cron.job command references venues or trial_ends_at. Any added date check or auto-disable job must turn these tests red.

**FU-3 — Lock down `venues.logo_url` (AS-156).** Stop owners from writing arbitrary URLs through direct PostgREST updates. Add a DB CHECK or guard-trigger condition: logo_url must be null or start with the project's venue-images public URL prefix and match the path `<venue_id>/logo/<uuid>.(jpg|png|webp)`. Alternatively, add logo_url to venues_guard and write it only through a SECURITY DEFINER function the confirm action calls. Add a live test: an owner's direct `update venues set logo_url='https://evil.example/x.png'` is rejected, while the normal upload flow still works.

**FU-4 — M7 test and robustness hardening (minor bundle).** (a) Live test asserting `cron.job` contains `delete-old-orders` with schedule `0 2 * * *` (AS-141). (b) PDF tests assert A4 page size (595.28×841.89) and that `isActive:false` tables are excluded (AS-184). (c) A markPaid test rejects a past date, and a decision on whether pending venue cards should show the trial line (AS-187). (d) AS-151 live test uses varied serve durations across days to prove weighted averaging through the DB, and replaces `if (x.ok)` guards in the AS-151, AS-149 and AS-051 live tests with hard asserts. (e) Fix the AS-158 e2e regex to accept the Serbian singular form "preostao je 21 dan", or pin the clock. Make the AS-159 last-day banner test assert the lastDay text. (f) A render test asserting all four best-seller picker links (AS-186). (g) Revoke staff sessions after an owner password reset (AS-146). Handle or test the case where both the profile insert and the rollback deleteUser fail, so it cannot leave an orphan auth user, and do not rely on the constraint-name string match (AS-144).

---

## Raw output

### npm run lint
```

> qr-order-easy@0.1.0 lint
> eslint .

LINT EXIT 0
```

### npm run typecheck
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

TSC EXIT 0
```

### npm test (vitest run --coverage)
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8

Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method
Not implemented: Window's scrollTo() method

 Test Files  211 passed (211)
      Tests  1509 passed (1509)
   Start at  10:23:53
   Duration  642.69s (tests 59%, environment 25%, setup 8%, import 7%, worker 1%)

    Isolate  211 workers spawned · ~842ms startup each (spawn + environment, per file)
             at least ~176.77s faster with isolate: false — reuses workers across files instead of one per file

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.31 |    92.34 |   93.51 |   96.08 |                   
 ...th)/na-cekanju |   92.85 |      100 |   66.66 |    90.9 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.34 |       90 |      80 |   97.14 |                   
  actions.ts       |   96.55 |    85.71 |   83.33 |     100 | 25                
  content.tsx      |     100 |     87.5 |     100 |     100 | 11                
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 src/app/admin     |   88.88 |      100 |      75 |   88.88 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...in/lokali/[id] |   84.21 |       80 |      80 |   84.21 |                   
  actions.ts       |   94.11 |      100 |     100 |   94.11 | 66-67             
  page.tsx         |       0 |        0 |       0 |       0 | 10-24             
 ...i/[id]/lozinka |   78.26 |    66.66 |   78.57 |   81.96 |                   
  actions.ts       |   94.73 |    66.66 |     100 |     100 | 20,34             
  loading.tsx      |       0 |      100 |       0 |       0 | 4                 
  page.tsx         |       0 |        0 |       0 |       0 | 9-30              
  ...word-form.tsx |     100 |    94.73 |     100 |     100 | 49                
 ...kali/[id]/meni |    57.6 |    33.33 |   66.66 |   58.66 |                   
  actions.ts       |   59.55 |    33.33 |   70.27 |   61.11 | ...28-129,143-146 
  page.tsx         |       0 |      100 |       0 |       0 | 7-20              
 ...in/lokali/novi |   86.66 |    81.81 |   77.77 |   89.28 |                   
  actions.ts       |     100 |       60 |     100 |     100 | 14-17             
  ...enue-form.tsx |   91.66 |     91.3 |     100 |     100 | 28,58             
  page.tsx         |       0 |      100 |       0 |       0 | 7-16              
 src/app/iskljucen |   66.66 |      100 |   33.33 |    62.5 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/app/osoblje   |    61.9 |    66.66 |      45 |   64.91 |                   
  actions.ts       |   60.34 |    66.66 |   41.17 |   63.46 | 14-48             
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...oblje/istorija |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 7                 
 ...blje/proizvodi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...soblje/stolovi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 src/app/panel     |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...nel/kategorije |    89.1 |     75.8 |   93.93 |   88.76 |                   
  actions.ts       |   83.87 |       65 |   90.47 |   82.69 | 32-40,95-99       
  image-action.ts  |   97.36 |    95.45 |     100 |   97.22 | 77                
 ...el/podesavanja |   95.74 |       75 |     100 |     100 |                   
  actions.ts       |   95.65 |       75 |     100 |     100 | 32-64,75          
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
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 ...mponents/admin |   99.24 |    91.59 |     100 |   99.18 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 31                
  ...s-section.tsx |     100 |       90 |     100 |     100 | 38,50,99          
 ...mponents/guest |   97.85 |       90 |     100 |   98.01 |                   
  ...gory-grid.tsx |      96 |    82.35 |     100 |   95.71 | 116-118           
  my-orders.tsx    |     100 |    82.35 |     100 |     100 | ...-53,65,128-132 
  ...e-buttons.tsx |   98.14 |    95.65 |     100 |   98.88 | 43                
 ...nts/guest/cart |   94.39 |    91.93 |    92.1 |   94.38 |                   
  ...menu-cart.tsx |   94.39 |    91.93 |    92.1 |   94.38 | ...37,195,222-223 
 ...mponents/panel |   95.37 |    91.78 |   93.64 |    97.4 |                   
  ...s-manager.tsx |   91.15 |    84.15 |   94.28 |   94.85 | ...59,186,248,281 
  ...ies-panel.tsx |   88.88 |      100 |   83.33 |   88.88 | 31                
  ...s-section.tsx |     100 |       90 |     100 |     100 | 29                
  home-summary.tsx |   91.66 |      100 |      50 |    90.9 | 48                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   96.87 |     87.5 |     100 |     100 | 37                
  ...f-section.tsx |     100 |     87.5 |     100 |     100 | 15                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  staff-list.tsx   |   93.33 |    81.81 |   92.85 |    97.5 | 88                
  ...f-section.tsx |     100 |       80 |     100 |     100 | 23-26             
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
  ...ings-form.tsx |   96.82 |      100 |   89.47 |   98.24 | 77                
 ...mponents/staff |   97.12 |    93.31 |   98.56 |   98.61 |                   
  history-list.tsx |   97.91 |    97.43 |     100 |     100 | 39                
  ...r-actions.tsx |   92.22 |    82.92 |   93.33 |   93.67 | 50,80-81,98,158   
  ...ucts-list.tsx |    98.5 |    97.72 |     100 |     100 | 71                
  ...uest-card.tsx |   97.05 |    92.85 |     100 |     100 | 24                
  ...-provider.tsx |   97.34 |    90.09 |    98.3 |   99.42 | 100               
  staff-tables.tsx |    87.5 |      100 |     100 |   85.71 | 17                
  tables-grid.tsx  |     100 |    93.18 |     100 |     100 | 27-36,103         
  time-ago.tsx     |     100 |    88.88 |     100 |     100 | 20                
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/admin     |     100 |    98.21 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   98.78 |    95.73 |     100 |   99.63 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  staff.ts         |   98.78 |    96.96 |     100 |     100 | 25,69             
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |   98.39 |    94.47 |   98.59 |   98.97 |                   
  cart.ts          |     100 |    93.87 |     100 |     100 | 45,55,137         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order.ts         |   99.02 |    98.82 |     100 |    98.8 | 148               
  t.ts             |      50 |      100 |      50 |      50 | 20                
 src/lib/menu      |   99.05 |    98.05 |     100 |     100 |                   
  ...gory-image.ts |   98.07 |    98.41 |     100 |     100 | 15                
  gallery.ts       |   92.85 |    85.71 |     100 |     100 | 32                
  ...e-compress.ts |     100 |    95.23 |     100 |     100 | 57                
  products.ts      |   98.86 |    96.66 |     100 |     100 | 61,96             
 src/lib/panel     |     100 |    95.23 |     100 |     100 |                   
  nav.ts           |     100 |    83.33 |     100 |     100 | 24                
 src/lib/qr        |   90.78 |       90 |   90.47 |    92.5 |                   
  logo.ts          |   76.19 |    89.79 |      60 |   72.72 | 25-34             
  pdf.ts           |   96.25 |    89.65 |     100 |     100 | 63,70             
  token.ts         |     100 |       90 |     100 |     100 | 19                
 src/lib/sound     |   98.44 |    93.97 |   95.83 |   99.09 |                   
  engine.ts        |   98.91 |    93.22 |   94.44 |   98.75 | 140               
  settings.ts      |      96 |    94.44 |     100 |     100 | 43                
 src/lib/staff     |   99.64 |    94.59 |     100 |     100 |                   
  history.ts       |     100 |    83.33 |     100 |     100 | 52                
  nav.ts           |     100 |    85.71 |     100 |     100 | 20                
  orders.ts        |     100 |    93.47 |     100 |     100 | 73,99             
  ...st-actions.ts |     100 |    91.66 |     100 |     100 | 38                
  requests.ts      |   97.29 |    88.88 |     100 |     100 | 26,99             
  tables.ts        |     100 |    88.88 |     100 |     100 | 49                
 src/lib/stats     |     100 |    97.14 |     100 |     100 |                   
  aggregate.ts     |     100 |     87.5 |     100 |     100 | 63,78             
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 654               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
 src/lib/venue     |     100 |    97.87 |     100 |     100 |                   
  logo-client.ts   |     100 |    95.65 |     100 |     100 | 23                
  settings.ts      |     100 |    98.59 |     100 |     100 | 113               
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.31% ( 4296/4507 )
Branches     : 92.34% ( 2897/3137 )
Functions    : 93.51% ( 1039/1111 )
Lines        : 96.08% ( 3655/3804 )
================================================================================
EXIT 0
```
