# M7 Scrutiny (pass 2): staff, statistics, settings and data retention

Date: 2026-12-22. Reviewer: scrutiny-validator (read-only), against `main` at 3c28503.
Features: F063–F073, F102, F103, F104, F169, F170, F171, F172, F173. Assertions: AS-033, AS-051, AS-052, AS-067, AS-068, AS-141–AS-160, AS-184–AS-188.

**Method.**
- 11 parallel reviewers. Each saw only the assertion text and the files a feature touched, never the handoffs. Related features were reviewed together: F063+F064, F065+F066, F067+F068, F069+F070+F103, F072+F073, F102+F104, F171+F173.
- I checked by hand every migration added since pass 1 (20261231100000 through 20261231140000), `src/lib/stats/fetch.ts`, `src/lib/venue/logo-client.ts` and `src/lib/auth/register-schema.ts`.
- I ran lint, typecheck and the full test suite. The first test run was stopped for low system memory while the reviewers were running, so I ran it again on its own. Full output is at the bottom.
- I created no test data and wrote nothing to the database. The test suite creates and cleans up its own `test-` data.

**Overall verdict: FAIL.** 3 assertions FAIL, all major, none a blocker. 34 PASS.
- **Not fixed from pass 1:** FU-3 (lock image URLs). The new CHECK constraints accept any host.
- **New finding:** stats reads can be silently cut off at the PostgREST 1000-row limit (AS-150).
- **Fixed from pass 1:** FU-1, FU-2 and FU-4.
- **Tooling:** lint and typecheck pass. Tests: 214 files and 1535 tests pass, 0 skipped. Coverage is 95.36% statements and 92.44% branches.

## Previous pass

Pass 1 (FAIL): 3 major failures.
- **AS-149 / AS-154:** "orders today" counted only served or rejected orders, by completion day, so open orders were missing.
- **AS-160:** no test exercised the guest side or staff with an expired trial.
- One major fragility, **AS-156:** an owner could write any URL to `venues.logo_url` through PostgREST.

Pass 1 asked for follow-ups FU-1 to FU-4. They became F169, F170, F171 and F172, plus F173, which extends F171 to category images.

| Pass-1 item | Status now |
|---|---|
| FU-1 (count orders received, AS-149/154) | **Fixed.** The trigger adds to `orders_count` by received day in Europe/Podgorica, rejected orders excluded, with no double count on serve. A live test (`AS-149-AS-154-orders-received-live.test.ts`) asserts 2 pending orders give today=2 on both the stats page and the home summary. It also checks the 23:50→00:10 boundary. The `if (ok)` guards are replaced by `assertOk`. The home serve-time card now says "(danas)". |
| FU-2 (expired trial, AS-160) | **Fixed.** A live test with trial_ends_at 5 days in the past checks the guest menu, submit_order, service requests, and staff reading and updating orders and requests under RLS. Status stays `trial`. The e2e test covers the guest menu, /panel and /osoblje. |
| FU-3 (lock logo_url, AS-156) | **NOT fixed.** The CHECK host pattern is `[A-Za-z0-9.-]+`, which matches any host. `https://evil.example/storage/v1/object/public/venue-images/<own_venue_id>/logo/<any-uuid>.png` passes. F173's `categories_image_url_check` has the same hole. The tests try only bad paths on the foreign host, never the correct path, so they mirror the regex rather than the intent. |
| FU-4 (minor bundle) | **Fixed**, item by item. (a) Cron probe plus live test for `delete-old-orders` / `0 2 * * *`. (b) A4 size and inactive-table tests. (c) Past-date rejection is tested, and pending venues show no trial or paid line, pinned by a test. (d) Weighted average proven through the DB (4.3 vs 3.5 mean-of-means). (e) Singular regex fixed, with a fixed-clock test, and the last-day text is asserted. (f) A 4-link picker render test. (g) Sessions are revoked after a password reset, the constraint-name match is removed, and orphan auth-user cleanup is in place. |

## Assertions

| ID | Verdict | Severity | Reason |
|---|---|---|---|
| AS-033 | PASS | — | Username is resolved to its synthetic email, then signInWithPassword. A live test logs in with the owner-created credentials, and a wrong password fails. |
| AS-051 | PASS | minor | The detail page loads stats through superadmin RLS. The live test runs as a real superadmin, and the other-owner and staff cases return empty or fail. Minor: no live anonymous check, and load errors are not sent to Sentry. |
| AS-052 | PASS | minor | The RPC checks is_superadmin, covers all 5 statuses and sums `orders_count`. The live test denies owner, staff and anon. Minor: since F169 the total excludes rejected orders and includes open ones. This is consistent with AS-149 but is a product decision to record. The live delta test is fragile on a shared DB. |
| AS-067 | **FAIL** | major | The upload flow itself works (magic bytes, 5 MB, own folder). But F173 claims to lock `categories.image_url`, and its CHECK accepts any host (`20261231140000_categories_image_url_check.sql:9`), so an owner can PATCH an attacker-hosted URL onto the guest menu. `AS-067-AS-068-AS-156-category-image-url-live.test.ts:49-59` does not test a foreign host with the correct path. |
| AS-068 | PASS | minor | The SQL gallery whitelist matches all 16 keys in `src/lib/menu/gallery.ts`, and `../`, unknown names and other extensions are rejected. Minor: the list is duplicated in SQL and TS with no drift test. |
| AS-141 | PASS | minor | `delete_old_orders()` deletes orders and service_requests by created_at < now()-7d, and items cascade. The cron job is asserted live (name, schedule, active), and the probe is service_role only. Minor: the job command is not asserted. Test ages 8/9/10/6/1 would not catch the window widening to about 8 days. Failures surface only in `cron.job_run_details`, which is itself purged after 7 days. |
| AS-142 | PASS | — | There is no FK or delete trigger from the stats tables to orders. Live tests delete orders and re-read identical stats. Counts written at insert are never decremented by deletion. |
| AS-143 | PASS | — | Only username and password are taken, with an auto-confirmed synthetic email. The venue comes from the session. Covered live. |
| AS-144 | PASS | major | citext unique plus a pre-check. A 23505 error is mapped by re-query, not by constraint name. Orphan auth users (no profile, older than 1 minute) are cleaned up. Fragile: owner registration accepts any email, including `<name>@staff.qr-order-easy.invalid` (`src/lib/auth/register-schema.ts:12`, `register-owner.ts:34`). That owner account has a profile, so the orphan cleanup skips it. Any owner can then permanently block staff username `<name>`, shown as "usernameTaken" although no profile uses it. The orphan-deletion path has only mock tests. |
| AS-145 | PASS | — | The list is filtered by own venue and role=staff, with RLS as backstop. The live test runs the page query as a real owner. |
| AS-146 | PASS | minor | Ownership is checked, then updateUserById, then `revoke_user_sessions`. The live test shows the old refresh fails and another staff member's session survives. Minor: middleware `getClaims()` accepts the old access token until it expires (about 1 h), though server pages use `getUser()`. If revoke fails after the password changed, the owner sees "generic". |
| AS-147 | PASS | minor | The auth user is deleted and the profile cascades. The live test shows login fails, getUser on the old session fails and RLS returns empty. Minor: same access-token window as AS-146. |
| AS-148 | PASS | — | profiles RLS plus `ownStaffOrError`. Live tests query another venue's staff directly and get nothing. |
| AS-149 | PASS | minor | Counts orders received per Podgorica day (open orders included, rejected excluded), summed by Monday week and month. Covered live by the F169 test. Minor: the e2e test uses `toContainText("1")`, which also matches 10, 11 and 21. Pre-F169 history is backfilled as served-per-day (an estimate). `NOW_DAY` is computed once when the test file loads. |
| AS-150 | **FAIL** | major | `fetchProductStats` (`src/lib/stats/fetch.ts:33-35`) is an unpaginated select ordered by day. PostgREST returns at most 1000 rows with no error. For "this month" or "last month", a venue selling about 33 or more distinct products a day loses the latest days, so the top 10 is silently wrong. No test covers more than 1000 rows. Also minor: grouping by name_snapshot splits renamed products and merges products with the same name. |
| AS-151 | PASS | — | The average is sum(seconds)/served. A live test with varied durations across days proves weighting through the DB (4.3 vs 3.5). Guards are replaced by `assertOk`. |
| AS-152 | PASS | — | Rejected orders add 0 seconds and 0 served, and product rows are written only for served orders. Covered live. |
| AS-153 | PASS | minor | 12 weekly or monthly buckets come from permanent tables. The live test seeds October data and the month edge. Minor: `fetchVenueStats` has no paging either (about 365 rows today, under the limit). Nothing older than 12 buckets can be reached. |
| AS-154 | PASS | minor | "Today" comes from the received-day count, "active" from a live venue-scoped count of pending..ready, and serve time is labelled "(danas)". A DB error shows an alert. Minor: the AS-154 live test itself hard-codes TODAY=2026-10-20 and never checks `today`, so only the F169 test guards it. A failure in any unused week, month or chart query hides the whole card. |
| AS-155 | PASS | — | Trimmed name of 1–120 characters in app and DB, owner-only through RLS. Live and e2e tests cover it. |
| AS-156 | **FAIL** | major | The upload flow works, but the FU-3 hardening is ineffective. `20261231110000_venues_logo_url_check.sql:8` accepts any host, so an owner can still store an external logo URL rendered to every guest (tracking pixel, arbitrary image). `AS-155-AS-156-AS-157-venue-settings-live.test.ts:139-141` misses this case. Also major: `src/lib/venue/logo-client.ts:27-38` deletes the just-uploaded file whenever `confirm` throws, including after the server has already saved the URL (network drop or timeout). The DB is then left pointing at a deleted logo. |
| AS-157 | PASS | minor | Strict `#rrggbb` in form, server and DB, so no CSS injection. The e2e test asserts the computed cart colours. Minor: the header and my-orders buttons are not asserted. |
| AS-158 | PASS | — | Podgorica calendar-day count, DST-safe, with Intl plural rules. A fixed-clock test checks the 21 (singular) and 22 strings, and the e2e regex accepts both forms. |
| AS-159 | PASS | minor | The 7/8/0 boundaries are tested, and the last-day text and warning state are asserted. Minor: on the last day the panel still says "last day" after the moment `trial_ends_at` passes, while the admin expiring list already drops the venue. |
| AS-160 | PASS | minor | Nothing gates access on trial_ends_at (status only). New live and e2e tests would fail on a date check in get_guest_menu, submit_order, create_service_request, venue_is_live or the app access logic. Minor: the "no cron touches venues" check scans only migration text inside `cron.schedule(...)`, so a job that calls a function, or one added from the dashboard, would pass. |
| AS-184 | PASS | minor | 2×2 grid, 4 per page, A4 595.28×841.89 asserted on every page. The real path filters `is_active` in the query (AS-090). Minor: the PDF-level `isActive` filter is dead code in production (the component always passes true). |
| AS-185 | PASS | minor | The logo is embedded once and drawn per card, counted per page in tests. Minor: logo failures (CORS, host mismatch, 404, WebP conversion) silently produce a PDF without the logo, with no message and no Sentry report. |
| AS-186 | PASS | — | Four periods with fixed-clock tests (Jan 1, leap year, DST). The render test asserts exactly 4 links and aria-current. |
| AS-187 | PASS | minor | Date required, past dates rejected (Podgorica time, tested), status and paid_until set together, shown on the card. The owner is blocked by venues_guard (live). Minor: no upper bound (9999-12-31 is accepted), and the input has no min. |
| AS-188 | PASS | minor | Active venues with paid_until in today..today+7 (inclusive, Podgorica). Minor: the empty-state text still mentions only trials, and only the pure function is tested. |

Counts: PASS 34 · FAIL 3 (all major) · INCONCLUSIVE 0 · blockers 0.

## Recommended follow-up features

**FU-5: Pin image URLs to this project's Storage host (AS-156, AS-067). Replaces the incomplete F171/F173 fix.**
- Owners must not be able to store a URL on a foreign host in `venues.logo_url` or `categories.image_url`.
- Hard-coding a host breaks local and CI, so use one of two env-safe designs:
  - (a) Store only the storage path (`<venue_id>/logo/<uuid>.<ext>`, `<venue_id>/categories/<category_id>-<uuid>.<ext>`, or `/galerija/<key>.webp`). Build the public URL in the app and in `get_guest_menu`, then tighten the CHECKs to path-only patterns.
  - (b) Store the expected public prefix in a per-environment DB setting written by migration or seed (for example a `private.app_settings` row), and compare the URL prefix to it in the CHECK or a trigger.
- Add live tests where an owner's direct update with `https://evil.example/storage/v1/object/public/venue-images/<own_venue_id>/logo/<uuid>.png` is rejected, and the same for the category form with its own category id. The normal upload and gallery flows must still pass.
- Also add a unit test asserting that the SQL gallery whitelist equals the keys in `src/lib/menu/gallery.ts`.

**FU-6: Do not delete a logo the server may already have saved (AS-156).**
- In `uploadLogoDirect` (`src/lib/venue/logo-client.ts`), remove the uploaded object only when the server returned an explicit rejection (`res.ok === false` from a completed call), not when `confirm` threw.
- If the call threw, re-read `venues.logo_url`. If it equals the new path, treat the upload as success; otherwise clean up.
- On the server, make sure nothing after `setLogoUrl` succeeds can turn the result into "generic".
- Add a unit test where `confirm` rejects after the server-side write and the file is not removed. Add a test that the post-save path keeps the DB URL and the file consistent.

**FU-7: Best-seller and chart reads must not truncate at 1000 rows (AS-150, AS-153).**
- `fetchProductStats` and `fetchVenueStats` must return complete results for any period. Either aggregate in SQL (an RPC or view returning per-product totals for a range, under the same RLS rules), or page with `.range()` until the rows run out.
- Add a live test that seeds more than 1000 `daily_product_stats` rows for one venue through real served orders (or a service-role fixture) within one month. Assert the top 10 includes a product sold only on the last day of the range.

**FU-8: Reserve the staff email domain (AS-144).**
- Owner registration, and any other path that creates an auth user from a user-supplied email, must reject addresses ending in `@staff.qr-order-easy.invalid`, case-insensitively. Use `registerSchema.email` with a new error key.
- Add a unit test for the schema, and a live test that registering an owner with that domain fails while staff username creation for that name still succeeds.

**FU-9: Minor M7 hardening bundle.** Optional; not needed for PASS.
- AS-141 test: also assert the job command calls `delete_old_orders()`, and use 7d+1h vs 6d23h ages.
- AS-160: extend the probe to return `cron.job.command` and assert an allow-list of job names.
- AS-154 live test: assert `today` for the owner's own venue.
- AS-149 e2e: replace `toContainText("1")` with an exact match.
- AS-146: return success with a warning, or retry, when revoke fails after the password changed. Document or shorten the access-token lifetime.
- AS-185: show an owner-facing notice when the logo cannot be embedded, and send the failure to Sentry.
- AS-188: make the empty-state text cover paid venues.
- AS-187: add an upper bound and a `min` on the date input.
- Record the decision that "orders" counts exclude rejected orders, for AS-052 and AS-149.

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
First run was stopped by the harness for low system memory while the 11 reviewers were running. This is the full output of the second run.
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

 Test Files  214 passed (214)
      Tests  1535 passed (1535)
   Start at  14:24:08
   Duration  1153.73s (tests 56%, environment 24%, import 9%, setup 9%, worker 1%)

    Isolate  214 workers spawned · ~1.51s startup each (spawn + environment, per file)
             at least ~320.62s faster with isolate: false — reuses workers across files instead of one per file

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.36 |    92.44 |   93.53 |    96.1 |                   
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
 ...mponents/admin |   99.24 |    92.43 |     100 |   99.18 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 31                
  ...s-section.tsx |     100 |    93.33 |     100 |     100 | 38,50             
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
 src/lib/auth      |   99.14 |    96.32 |     100 |   99.65 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  staff.ts         |     100 |    98.75 |     100 |     100 | 84                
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
Statements   : 95.36% ( 4319/4529 )
Branches     : 92.44% ( 2913/3151 )
Functions    : 93.53% ( 1041/1113 )
Lines        : 96.1% ( 3674/3823 )
================================================================================
EXIT 0
```
