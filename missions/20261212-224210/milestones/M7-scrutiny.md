# M7 Scrutiny (pass 3): staff, statistics, settings and data retention

Date: 2026-12-22. Reviewer: scrutiny-validator (read-only), against `main` at d9e60d3.
Features: F063–F073, F102, F103, F104, F169–F177. Assertions: AS-033, AS-051, AS-052, AS-067, AS-068, AS-141–AS-160, AS-184–AS-188.

**Method.**
- 5 parallel reviewers, each given only assertion text and touched files (no handoffs): F174, F175, F176, F177, plus one regression reviewer for all earlier M7 features against `git diff 3c28503..HEAD`.
- I read migrations 20261231150000 (image path checks), 20261231160000 (stats RPC), 20261231170000 (cron probe), `src/lib/storage/stored-image.ts`, `src/lib/stats/fetch.ts`, `src/lib/venue/logo-client.ts` and `src/lib/auth/register-schema.ts` myself.
- Read-only probe of the hosted auth settings endpoint (`/auth/v1/settings`, public anon key, nothing printed): `disable_signup:false`, `mailer_autoconfirm:false`.
- Lint and typecheck first. Then the full test suite, run once on its own after all reviewers had finished.
- I created no test data and wrote nothing to the DB. One reviewer briefly made a temporary script (`.tmp-probe.mjs`) in the repo root and deleted it right away; git status is unchanged. The suite creates and cleans up its own `test-` data.

**Overall verdict: PASS.** 37 PASS, 0 FAIL, 0 INCONCLUSIVE, 0 blockers. Two major fragilities remain (AS-156 race, AS-144 public signup). Neither breaks its assertion today. Both get optional follow-ups.
- **Tooling:** lint exit 0, typecheck exit 0. Tests: 220 files and 1564 tests pass, 0 failed. Coverage 95.36% statements, 92.44% branches.

## Previous passes

- **Pass 1 (FAIL, 3 major):** AS-149/AS-154 counted only completed orders as "today"; AS-160 had no guest/staff expired-trial test; AS-156 allowed any `logo_url`. Follow-ups FU-1..FU-4 → F169–F172 (+F173).
- **Pass 2 (FAIL, 3 major):** AS-156/AS-067 URL CHECKs accepted any host (FU-5); the logo client deleted a file the server may already have saved (FU-6); AS-150 stats reads truncated at 1000 rows (FU-7). Also FU-8 (reserve staff email domain, AS-144 fragility) and FU-9 (minor bundle). These became F174–F177.

| Pass-2 item | Status now |
|---|---|
| FU-5 (image URLs, AS-156/067/068) | **Fixed.** The DB stores only paths. CHECKs are built from the row's own ids: `^<venue id>/logo/<uuid36>\.(jpg|png|webp)$` and `^<venue_id>/categories/<category id>-<uuid36>\.(…)$`, or the 16-key `/galerija/` whitelist. Foreign hosts, full URLs, `..`, leading `/` and another venue's path are rejected live with the owner's JWT. A unit test pins the SQL gallery list to `gallery.ts`. All readers (guest menu resolve, admin menu, categories, settings, QR PDF) build the URL through `storedImageUrl`. Products have no image column. No seed writes these columns. |
| FU-6 (logo delete after save, AS-156) | **Fixed as specified**, with a residual race (major, see AS-156). If confirm throws, the client re-reads; it keeps the file if the DB has the new path or the state is unknown, and deletes otherwise. Old-logo cleanup and `revalidatePath` after a successful save are wrapped, so no "generic" after save. Tests fail if the re-read is removed or inverted. |
| FU-7 (1000-row truncation, AS-150/153) | **Fixed.** `stats_product_totals` / `stats_venue_totals` are SECURITY INVOKER, `search_path=''`, execute only for `authenticated`, so the RLS on the daily tables still applies. They aggregate per period, and `fetch.ts` also pages with `.range()` in a deterministic order. The live test seeds 1160 product rows plus a product sold only on the last day, and asserts it is #1 and a common product totals 29. The old code would return 25 and miss it. Other-owner and anon reads return empty. |
| FU-8 (staff email domain, AS-144) | **Fixed in the app.** `registerSchema` trims, lowercases and rejects `@staff.qr-order-easy.invalid` (`emailReserved`). Both registration paths (public and superadmin new venue) use it. Live test: registration is rejected, no venue is created, the staff name stays usable. **Residual (major):** hosted GoTrue public signup is enabled, so `auth.signUp` with the anon key can still create an unconfirmed staff-domain user. Orphan cleanup self-heals it after 1 minute. |
| FU-9 (minor bundle) | **Done.** Retention test uses 7d+1h / 6d23h and asserts the job command calls `delete_old_orders()`. Probe returns `command` (service_role only) and AS-160 asserts an exact job allow-list plus a forbidden-word regex. AS-154 live test asserts `today: 1`. AS-149 e2e uses an exact `toHaveText("1")`. AS-146 retries the revoke, then returns success with a `sessionsNotRevoked` warning and reports to Sentry. AS-185 shows a notice and sends to Sentry when the logo can't be embedded. AS-188 empty text covers paid venues. AS-187 has a 10-year cap plus `min`/`max`. The AS-052 decision is recorded in `platform-stats.ts`, and the live test proves rejected orders are excluded. |

## Assertions

| ID | Verdict | Severity | Reason |
|---|---|---|---|
| AS-033 | PASS | — | Username → synthetic email → signInWithPassword, unchanged. A live test logs in with owner-created credentials. Moving the domain constant is covered by the staff live test. |
| AS-051 | PASS | minor | The venue detail goes through `loadOwnerStats` → RPC under superadmin RLS, and the live test covers superadmin allowed vs owner/staff denied. Minor: no live anonymous check; load errors are not sent to Sentry. |
| AS-052 | PASS | minor | The RPC is superadmin-gated, covers 5 statuses and sums `orders_count`. A live test now proves a rejected order is not counted. Minor: the delta test is fragile on a shared DB; the "decision" is an unused constant. |
| AS-067 | PASS | minor | Path-only CHECK bound to venue and category ids, tested live (foreign host, other venue, other category, logo folder). Minor: an owner can PUT arbitrary bytes with an image MIME into their own folder and PATCH the path, which skips the app's magic-byte check (same-origin Storage only). |
| AS-068 | PASS | minor | 16-key whitelist in SQL with a drift test against `gallery.ts`. Minor: the drift test parses SQL text with a regex. |
| AS-141 | PASS | minor | Orders and service_requests older than 7 days are deleted, with tight 7d+1h/6d23h ages. The cron job's name, schedule, active flag and command are asserted live. Minor: failures surface only in `cron.job_run_details`. |
| AS-142 | PASS | — | The RPC reads only the permanent daily tables. Live tests delete orders and re-read identical stats. |
| AS-143 | PASS | — | Username and password only, auto-confirmed synthetic email, venue taken from the session. Covered live. |
| AS-144 | PASS | major | citext unique plus pre-check plus orphan cleanup. The owner schema rejects the staff domain (tested live and in unit tests). Fragile: hosted public signup is enabled (`disable_signup:false`) and no DB hook guards the domain. Anyone with the anon key can `auth.signUp` as `<name>@staff.qr-order-easy.invalid`. For about 1 minute, until orphan cleanup deletes the unconfirmed user, the owner gets "usernameTaken". It also spends the email rate limit on undeliverable mail. The app never uses `signUp` (admin createUser only), so signup can be turned off safely. |
| AS-145 | PASS | — | Own venue, role=staff, RLS backstop. The page query runs live as a real owner. |
| AS-146 | PASS | minor | Ownership check, updateUserById, then revoke (retried). On revoke failure it returns success with a warning toast and Sentry. Old refresh tokens fail (live). Minor: the access token stays valid up to about 1 h in middleware `getClaims()`, which the message documents. |
| AS-147 | PASS | minor | The auth user is deleted and the profile cascades. Login fails and RLS returns empty (live). Minor: the same access-token window. |
| AS-148 | PASS | — | profiles RLS plus `ownStaffOrError`. Cross-venue queries return nothing (live). |
| AS-149 | PASS | minor | Received-day counts by Podgorica day, Monday week and month. Covered live (F169) and by an exact e2e match. Minor: pre-F169 history is backfilled as served per day (estimate). |
| AS-150 | PASS | minor | SQL aggregate plus paging, and the >1000-row live test would catch truncation. Minor: grouped by `name_snapshot` (renames split, same names merge; documented); the paging unit fake ignores `.range()` arguments, so an offset bug is only caught when there are more than 1000 aggregated rows, which no test produces; an invalid `p_period` returns empty, not an error. |
| AS-151 | PASS | — | sum(seconds)/served, weighting proven live (4.3 vs 3.5). |
| AS-152 | PASS | — | Rejected orders add 0 seconds and 0 served, and product rows are written only for served orders. Covered live. |
| AS-153 | PASS | minor | 12 weekly or monthly buckets from permanent tables via the RPC (Monday weeks). Live test with an October seed and the month edge. Minor: `AS-153-stats-aggregate.test.ts` still tests `aggregateVenueStats`/`aggregateProductStats`, which production no longer calls (dead code). |
| AS-154 | PASS | minor | Today, active and serve time ("danas") are shown. The live test now asserts `today`. A DB error shows an alert. Minor: one failing sub-query hides the whole card. |
| AS-155 | PASS | — | Trimmed name, 1–120 characters, owner-only. Live and e2e tests. |
| AS-156 | PASS | major | Path-only CHECK (FU-5 fixed). Confirm-throw handling (FU-6) as specified. Fragile (`src/lib/venue/logo-client.ts:31-42`): confirm normally throws only on a transport failure, when the server request may still be in flight. If the client's re-read lands before the server's UPDATE, it sees the old value, deletes the new object, and the server then saves a path to a deleted file. The window is narrow, but it breaks "DB never points at a deleted logo". No test covers it. Minor: after the recovery path returns `url:null`, the preview stays stale, possibly showing the deleted old logo, until reload. Minor: `storedImageUrl` passes through any value starting with `/` or `http(s)://` (e.g. `//evil.com/x`); only the CHECK protects guests. |
| AS-157 | PASS | minor | Strict `#rrggbb` in form, server and DB. The e2e test asserts the computed cart colours. Minor: header and my-orders button colours are not asserted. |
| AS-158 | PASS | — | Podgorica calendar days, DST-safe, Intl plurals, fixed-clock tests. |
| AS-159 | PASS | minor | The 7/8/0 boundaries and last-day text are tested. Minor: "last day" is still shown after `trial_ends_at` passes. |
| AS-160 | PASS | minor | No trial_ends_at gating anywhere. Live and e2e tests cover guest, staff and RPCs. The cron allow-list is exact. Minor: the command regex would miss a job that calls a function which touches venues. |
| AS-184 | PASS | minor | 2×2 grid, A4 asserted on every page, card layout unchanged by F177. Minor: the PDF-level `isActive` filter is dead code. |
| AS-185 | PASS | minor | The logo is embedded once and drawn per card. Embed failure now gives a notice and a Sentry report (tested per reason). Minor: when `NEXT_PUBLIC_SUPABASE_URL` is missing, `storedImageUrl` returns null and the logo is skipped silently, before `onFail`. |
| AS-186 | PASS | — | Four periods, fixed-clock tests. A cross-month "last 7 days" is merged by `topProducts`. |
| AS-187 | PASS | minor | Required, not in the past, at most 10 years (server, Podgorica time), `min`/`max` on the input, shown on the card. Minor: the client's "today" uses the browser clock. |
| AS-188 | PASS | minor | Active venues with paid_until in today..+7 (inclusive). Empty text fixed. Minor: only the pure function is tested. |

Counts: PASS 37 · FAIL 0 · INCONCLUSIVE 0 · blockers 0 · major fragilities 2 (AS-144, AS-156).

## Recommended follow-up features (optional; not needed for M7 PASS)

**FU-10: Turn off public GoTrue signup or guard the staff domain (AS-144).** The app creates every auth user through the admin API (`register-owner.ts`, `staff.ts`, `create-superadmin.ts`) and never calls `auth.signUp`. Set "Allow new users to sign up" to off on the hosted project (`disable_signup=true`) through the Management API or MCP, and in `supabase/config.toml` (`[auth] enable_signup = false`) for local and CI. Alternatively, or additionally, add a `before_user_created` auth hook that rejects `@staff.qr-order-easy.invalid` unless the request comes from service_role. Add a live test: `anon.auth.signUp({email:"x@staff.qr-order-easy.invalid"})` fails, and a fresh staff username with that name succeeds right away. Re-check that owner registration and superadmin venue creation still work.

**FU-11: Remove the logo re-read race and tidy the recovery path (AS-156).** In `uploadLogoDirect`, when `confirm` throws, never delete the uploaded object. Return "generic" (or success if a re-read shows the new path) and leave unreferenced logo objects to a server-side sweep. The server already deletes the old object after a successful update; add a cleanup of unreferenced `<venue>/logo/*` objects in `confirmVenueLogo` or a periodic job. On the success-after-recovery path, call `router.refresh()` so the preview shows the new logo. Tighten `storedImageUrl` to pass through only `^/galerija/[a-z-]+\.webp$` and return null for any other leading `/` or `http(s)://` value. Unit tests: confirm throws and re-read returns the old value → object not removed; `storedImageUrl("//evil.com/x.png")` and `("https://evil/x")` → null.

**FU-12: Minor test hygiene (AS-150, AS-153, AS-068).** Make the paging fakes honour the `.range(from,to)` arguments and assert the offsets requested. Delete the now-unused `aggregateVenueStats`/`aggregateProductStats` and their tests, or wire them back in. Make the RPCs raise on an invalid `p_period` instead of returning empty. Optionally move the SQL gallery whitelist into a table or function that the drift test can query instead of regex-parsing migration text.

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

### npm test (vitest run --coverage), run once on its own after all reviewers finished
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

 Test Files  220 passed (220)
      Tests  1564 passed (1564)
   Start at  20:02:30
   Duration  1291.77s (tests 51%, environment 28%, import 10%, setup 9%, transform 1%, worker 1%)

Environment  jsdom was created 220 times · 333.17s total, 28% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.36 |    92.44 |   93.45 |   96.13 |                   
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
 ...nel/kategorije |   91.57 |    77.58 |   96.77 |   91.56 |                   
  actions.ts       |   88.13 |    68.42 |      95 |   87.75 | 33-37,92-96       
  image-action.ts  |   97.14 |       95 |     100 |   96.96 | 74                
 ...el/podesavanja |   93.47 |    77.77 |     100 |   97.61 |                   
  actions.ts       |   93.33 |    77.77 |     100 |   97.56 | 74                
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
 ...mponents/admin |   99.25 |    92.62 |     100 |    99.2 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 32                
  ...s-section.tsx |     100 |    93.33 |     100 |     100 | 38,50             
 ...mponents/guest |   97.85 |       90 |     100 |   98.01 |                   
  ...gory-grid.tsx |      96 |    82.35 |     100 |   95.71 | 116-118           
  my-orders.tsx    |     100 |    82.35 |     100 |     100 | ...-53,65,128-132 
  ...e-buttons.tsx |   98.14 |    95.65 |     100 |   98.88 | 43                
 ...nts/guest/cart |   94.39 |    91.93 |    92.1 |   94.38 |                   
  ...menu-cart.tsx |   94.39 |    91.93 |    92.1 |   94.38 | ...37,195,222-223 
 ...mponents/panel |   94.72 |    90.49 |   92.61 |   96.94 |                   
  ...s-manager.tsx |   91.15 |    84.15 |   94.28 |   94.85 | ...59,186,248,281 
  ...ies-panel.tsx |   88.88 |      100 |   83.33 |   88.88 | 31                
  ...s-section.tsx |     100 |       90 |     100 |     100 | 30                
  home-summary.tsx |   91.66 |      100 |      50 |    90.9 | 48                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   95.12 |       90 |   83.33 |     100 | 40                
  ...f-section.tsx |     100 |    83.33 |     100 |     100 | 16                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  staff-list.tsx   |   93.61 |    83.33 |   92.85 |   97.56 | 89                
  ...f-section.tsx |     100 |       80 |     100 |     100 | 23-26             
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
  ...ings-form.tsx |   91.04 |    89.55 |      85 |   93.33 | 75-77,83          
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
 src/lib/admin     |     100 |    98.29 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   99.15 |    96.35 |     100 |   99.65 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  staff.ts         |     100 |    98.78 |     100 |     100 | 84                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |    98.4 |    94.52 |   98.61 |   98.98 |                   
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
 src/lib/qr        |   91.15 |    92.22 |    90.9 |    92.8 |                   
  logo.ts          |   78.72 |    93.87 |   66.66 |   75.67 | 25-34             
  pdf.ts           |   96.29 |    89.65 |     100 |     100 | 63,70             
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
 src/lib/stats     |     100 |    95.23 |     100 |     100 |                   
  aggregate.ts     |     100 |    81.25 |     100 |     100 | 63,78             
  fetch.ts         |     100 |    96.96 |     100 |     100 | 39                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 668               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
 src/lib/venue     |     100 |       98 |     100 |     100 |                   
  logo-client.ts   |     100 |    96.55 |     100 |     100 | 25                
  settings.ts      |     100 |    98.59 |     100 |     100 | 119               
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.36% ( 4379/4592 )
Branches     : 92.44% ( 2963/3205 )
Functions    : 93.45% ( 1042/1115 )
Lines        : 96.13% ( 3727/3877 )
================================================================================
TEST EXIT 0
```
