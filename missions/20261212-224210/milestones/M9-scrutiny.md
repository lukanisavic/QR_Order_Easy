# M9 scrutiny, pass 3: Završno (demo, testovi, brzina, objava)

- Date: 2026-12-26. HEAD reviewed: 6d6f8dd (code identical to 80c199c, which is origin/main and in production; the later commit changes only `missions/`).
- Method: 40 read-only reviewers, one per M9 feature (31 from pass 2 plus F202-F209 and F222). Each got only assertion text and touched files, no handoffs. The validator ran the suites, re-read the code behind the major findings, and tested several of them (below).
- Retired by the user and not checked: AS-019, AS-020, AS-180, AS-196. M10 code was read only where an M9 assertion depends on it.
- Passes 1 and 2: pass 2 is kept below; pass 1 is in git history (this file at 99bd1e6).

## Overall verdict: FAIL

No blocker is left: both pass 2 blockers are fixed. Five assertions fail with severity **major**:

- **AS-167:** many handled database, Storage and auth failures still never reach Sentry.
- **AS-067, AS-150, AS-153, AS-185:** the behaviour reads correct today, but I broke each one on purpose in a copy and all 1918 offline tests stayed green. By reading, no live or e2e test covers them either.

The other 45 assertions pass. AS-119 passes with little margin on some phones.

## Changes since pass 2

| Pass 2 item | Status now |
|---|---|
| FU-A passwords sent to Sentry (blocker) | Fixed (F202). Correct SDK 11 options plus scrubbing; a production-build test runs in CI. New smaller gap: a table code can leave in a stack frame file name (finding 3). |
| FU-B LCP (blocker) | Fixed for ordinary menus (F203, F209, F216). See experiment 1 for the remaining margin. |
| FU-C hung guest poll | Fixed (F204). The poll is a cancellable GET outside the action queue; e2e covers it. |
| FU-D realtime resubscribe | Fixed (F205). Minor timing gaps remain. |
| FU-E handled failures | Partly fixed (F206). Login, session, venue access and statistics report; many other paths do not (finding 1). |
| FU-F image deletion | Fixed (F207). A sub-second race and an orphan-file gap remain, both minor. |
| FU-G script and test safety | Mostly fixed (F208, F222). One script was missed (finding 4). |
| Sentry delivery check in CI | Still **skipped**: the GitHub secrets/variable are not set. Needs the user. |

## Validator experiments

All on an isolated copy of HEAD in a temp folder, with fake keys and a mock Supabase on 127.0.0.1. Nothing touched production or the live database.

1. **LCP** (production build, project throttling: 562.5 ms, about 1.5 Mbit/s, CPU 4x, HTTP/2; limit 3000 ms). Pixel 7 is the profile the project's test uses. DPR 3 is the same profile with a sharper screen, which many current phones have.

   | Menu (12 categories) | Pixel 7 (DPR 2.6), ms | DPR 3, ms |
   |---|---|---|
   | Gallery images only | 2248-2300 (optimizer cache empty) | 2692-2736 |
   | 4 uploaded photos | 2312-2412 | 2820-2900 |
   | 9 uploaded photos + logo, typical detail (2-13 KB each at 256 px) | 2412-2440 | 2864-2944 |
   | 9 uploaded photos + logo, high detail (about 15 KB each) | **3016-3120** | **3876-3912** |
   | 300 products with 120-character texts | 2376-2480 | not measured |

   - 4 or 5 samples per cell. Rows are warm unless noted.
   - Skipping the warm-up made no visible difference here (2320-2384 cold against 2312-2412 warm). This does not reproduce Vercel's optimizer, where F216 recorded one cold sample of 3524 ms.
   - Limits: localhost, not Vercel; mock database with 40 ms delay; the high-detail photo has synthetic grain and is about as heavy as the heaviest gallery photo, so nine of them is a hard case.
2. **Deliberate faults.** Six faults were applied together and 238 offline test files (all except `AS-169.test.ts`) were run: **1918 of 1918 tests passed.** The faults were confirmed still in place afterwards.
   - JPG removed from the allowed category image types
   - the logo not passed to the PDF export
   - the chosen period and chart not passed to the statistics page
   - the app's SQLSTATE constant changed from `QR182`
   - the Sentry flush removed from `reportFailure`
   - `--coverage` removed from the `test` script (turns the 90% gate off)

   A first attempt was invalid (a late file copy restored the originals); it served as a clean run, also 1918 of 1918. Live and e2e tests were not run against the faults.
3. **Table code in Sentry.** `scrubEvent` was given an event with a frame file name `app:///<venue>/<code>` and a path `/m/<code>?a=1`. Both came out unchanged, while the request URL was scrubbed. That a real browser produces such a frame is suspected from the SDK code, not observed.

## Assertions

| AS | Verdict | Severity | Reason |
|---|---|---|---|
| AS-013 | PASS | minor | Real submit e2e. A very short emoji-only message passes the form check but fails in the database, with no useful message. |
| AS-015 | PASS | minor | Default sender is now tested. One attempt, no retry; nothing asserts the venue name in the email. |
| AS-024 | PASS | minor | Exact four fields. The account-recovery function behind registration is not tested directly (finding 5). |
| AS-030 | PASS | - | Live login by username. |
| AS-032 | PASS | minor | Same answer for unknown user and wrong password. No test feeds `user_banned` or `email_not_confirmed`. |
| AS-035 | PASS | minor | Superadmin logout is proven end to end; for owner and staff the e2e checks only the address after logout. |
| AS-036 | PASS | - | Proxy and page guards; the new menu address cannot skip a guard. |
| AS-037 | PASS | minor | All admin pages are guarded; the HTML test omits messages, venue detail and venue menu. |
| AS-038 | PASS | - | All 7 owner pages checked in e2e with controls. |
| AS-040 | PASS | minor | e2e proves it. Dropping the owner-role filter would go unnoticed. |
| AS-041 | PASS | minor | `?page=` is now tested; that the "next" link exists on page 1 is not. |
| AS-043 | PASS | - | e2e through the UI. |
| AS-044 | PASS | - | Exact end instants. |
| AS-046 | PASS | minor | Disable writes only status; orders, staff and statistics are not asserted. |
| AS-047 | PASS | - | UI and database both refuse. |
| AS-048 | PASS | minor | Same QR reopens the menu; no test sends an order after re-enabling. |
| AS-049 | PASS | - | Badge and date checked through the UI. |
| AS-053 | PASS | - | Window edges tested. |
| AS-056 | PASS | minor | Search is correct; no test proves it reaches venues on other pages. |
| AS-057 | PASS | minor | Real JWT tests plus CI mutation. Nothing lists new database functions that could expose orders. |
| AS-060 | PASS | minor | Error 42501 for anon. Same gap as AS-057. |
| AS-062 | PASS | - | anon has no table rights; live tests. |
| AS-067 | **FAIL** | major | JPG, PNG and WebP work in the code, but no test selects a JPG. Removing JPG kept every offline test green, and no e2e or live test uses a JPG. |
| AS-068 | PASS | - | e2e checks click, DB value and image. |
| AS-070 | PASS | - | e2e reads the stored row. |
| AS-088 | PASS | minor | Real download is now decoded. Cyrillic table names still collapse to the same file name. |
| AS-092 | PASS | - | UI and database both refuse. |
| AS-098 | PASS | - | Logo and colour survive the redesign. |
| AS-111 | PASS | minor | Hung poll fixed. No test fixes the 3 s interval. |
| AS-113 | PASS | minor | Two-device e2e. If the guest's own table is deleted, the list goes empty. |
| AS-116 | PASS | - | Now checks menu, cart, orders and error pages. |
| AS-119 | PASS | major | Green in CI and in my ordinary cases. Fragile: DPR 3 is within 56-308 ms of the limit and is not measured by any test; nine detailed photos exceed it. |
| AS-122 | PASS | minor | 2 s e2e and resubscribe. The "no refresh" check compares a value that is always 1, so it cannot fail. |
| AS-127 | PASS | - | Survives reload in e2e. |
| AS-128 | PASS | - | All states tested. |
| AS-133 | PASS | - | Table, kind and sound per kind. |
| AS-144 | PASS | - | Unique column, race handled, live test. |
| AS-150 | **FAIL** | major | Data per period is right, but nothing tests that the owner's chosen period reaches the page. Dropping it kept every offline test green; the e2e never clicks a best-seller period. |
| AS-153 | **FAIL** | major | Same gap for weekly/monthly. The e2e checks only the address and that the last bar is 1, which is also true in the weekly view. |
| AS-156 | PASS | minor | Upload, replace, remove. Logo orphan listing has no test. |
| AS-161 | PASS | minor | e2e proves it. An auth outage during a password change is not reported (counted under AS-167). |
| AS-164 | PASS | minor | Live check passed. Re-seeding after an owner rename would add duplicates. |
| AS-165 | PASS | minor | Lines 97.03%, branches 93.10%, functions 95.17%, statements 96.00%. The guard test looks at the wrong script. |
| AS-166 | PASS | - | Full flow through the UI, required on two CI projects. |
| AS-167 | **FAIL** | major | Uncaught errors are captured. Several handled failures are not (finding 1). |
| AS-168 | PASS | - | Production serves 80c199c = origin/main; Deploy smoke green on it. |
| AS-169 | PASS | - | Lint 0 errors, typecheck 0, build 0; CI green on 80c199c. |
| AS-182 | PASS | minor | Delete is refused in all cases. If the app's error constant drifts, only the message in a rare race is wrong, and no test notices. |
| AS-185 | **FAIL** | major | The code passes the logo to the PDF, but removing that kept every offline test green, and no e2e downloads the PDF. The WebP conversion used for normal logos is never run by a test. |
| AS-190 | PASS | minor | Card shows table, method and time. The amount pattern misses plain numbers such as "12". |

Two calls differ from single reviewers. AS-167: one of five kept PASS, four said FAIL; I take FAIL because an owner's whole section can be down with no record. AS-119: three were inconclusive because they could not measure; I measured.

## Findings that need action

1. **Major, AS-167: failures nobody hears about.** Confirmed in code:
   - A failed query shows "could not load" and reports nothing: `categories-section.tsx:21`, `products-section.tsx:19`, `tables-section.tsx:19`, `staff-section.tsx:21`, `venue-settings-section.tsx:16`, `trial-banner.tsx:14` (in `src/components/panel/`), `src/components/admin/venue-menu-section.tsx:29,41`.
   - Password change: an auth 5xx or network error becomes a generic message (`src/lib/auth/change-password.ts:77,84`).
   - Browser upload to Storage fails: `src/lib/menu/category-image-client.ts:32`, `src/lib/venue/logo-client.ts:25`.
   - QR PDF and PNG creation in the browser: `qr-pdf-export.tsx:62`, `table-qr.tsx`.
   - Wrong message, reported by one reviewer and not re-read by me: a database error shown as "not found" in the product actions, and orphan-lookup errors shown as "name/email taken" (`staff.ts:82`, `register-owner.ts:41`).
2. **Major, tests that cannot see a loss:** AS-067 (JPG), AS-150/AS-153 (`src/app/panel/statistika/page.tsx:21`), AS-185 (`qr-pdf-section.tsx:26`, `src/lib/qr/logo.ts` `webpToPng`).
3. **Major, privacy:** `src/lib/sentry-scrub.ts` does not clean `filename`/`abs_path` in stack frames, so a table code can leave (experiment 3).
4. **Major, safety:** `scripts/check-prerender-warnings.mjs:86` creates an owner, a staff member and a **superadmin** with the password "Lozinka-123", which is written in the repo, in whatever database `.env` points to. Delete errors are ignored and Ctrl+C skips the cleanup. CI uses a local database; a manual run here would use production. The live database has only the 3 known accounts now.
5. **Major, safety of data:** `orphan_owner_auth_user_id` decides which login a registration may delete. Its SQL is correct today, but no test would notice losing the "has no profile" condition, which would let a registration delete a real owner's account.
6. **Major, safety of data:** `tests/unit/AS-141-retention-live.test.ts` runs the real cleanup for **all** venues on the live database. It deletes orders older than 7 days, the same ones the nightly job deletes. The user's orders are about a day old, so nothing was lost in this run.
7. **Major margin, AS-119:** see experiment 1. The perf test measures one phone type, one short product text and drinks-only menus. Its "cold" sample now runs after warming.
8. **Minor, flaky test:** `test_AS_115_failed_request_shows_error_and_keeps_both_choices` failed once. It waits for the error text and then expects the buttons to be enabled at once, while the request is still finishing. The product code looks right.
9. **Minor, staff list:** when list reloads overlap, a new order can disappear for up to about 30 s (`staff-orders-provider.tsx:195-232`). Read from code, narrow timing.
10. **Minor, first-image check** ignores the Piće/Hrana group (`src/lib/guest/first-image.ts`), so a deleted first food image is not caught when the menu opens on Hrana.

## Recommended follow-up features

**FU-1 (major, AS-167): report every handled infrastructure failure.** Use `reportFailure` in all places in finding 1, including browser failures (Storage upload, QR PDF/PNG, realtime channel that stays down). Return a generic error, not "not found" or "taken", when the database fails. Never send user input. Add one test per path, plus a test that scans server sections for a checked `.error` without a report. Also assert that `reportFailure` flushes.

**FU-2 (major, AS-067, AS-150, AS-153, AS-185, AS-182): tests that notice a loss.** Upload a real JPG through the category form in e2e. In the statistics e2e, seed an older sale, choose another period and the monthly chart, and assert that the content changes. Set a WebP logo and download the PDF in a real browser, then assert the card contains the logo. Feed the literal `QR182` through `deleteTable`. Check each new test by breaking the behaviour once.

**FU-3 (major, security): no known passwords, no table codes in Sentry.** In `check-prerender-warnings.mjs` use random passwords, refuse a non-local database unless explicitly allowed, clean up on Ctrl+C, and fail loudly when a delete fails. Extend the password scan to `scripts/`, `tests/perf`, `tests/smoke` and `tests/helpers`. Clean `filename` and `abs_path` in Sentry frames while keeping script paths usable for source maps.

**FU-4 (major, data safety): guard the dangerous database paths.** Add local-stack tests for `orphan_owner_auth_user_id` (old account with a profile, old account without one, anon refused). Make the AS-141 retention test refuse a remote database unless explicitly allowed. Add a catalog test with an allow-list of functions and views that anon and signed-in users can reach (AS-057, AS-060). Rename the `F136`/`F143` test venues so the cleanup tools recognise them.

**FU-5 (major, AS-119): margin for sharp screens and detailed photos.** Cap the category image at the 256 px variant or lower its quality on DPR 3, and limit how many first-screen images load at once. Add perf cases for DPR 3, nine uploaded detailed photos, a menu that opens on Hrana, varied product texts, and one unwarmed sample. All must stay under 3 s. Make the first-image check use the opening group. Add `messages/**`, `src/lib/storage/**` and the Sentry client files to the `perf.yml` paths.

**FU-6 (minor): test and UI leftovers.** Fix the AS-115 test race; replace the "no refresh" check with a marker on `window`; check `--coverage` in the `test` script; reopen `/panel` and `/osoblje` after logout in e2e; keep orders that arrive during a list reload; handle emoji length in the contact form.

**Needs the user:** set `SENTRY_PROBE_TOKEN`, `SENTRY_READ_TOKEN` and `SENTRY_ORG` in GitHub so the automatic Sentry delivery check runs.

## Test run

- `npm run lint`: exit 0 (24 warnings, all in generated `.vitest` reports). `npm run typecheck`: exit 0. Build (isolated copy): exit 0.
- Unit tests, split and merged: **304 of 306 files passed, 1 failed, 1 skipped; 2342 tests passed, 1 failed, 4 skipped.** The merged run exited 1. Coverage is above 90 on all four metrics.
  - Offline (3 workers): 238 of 239 files, 1921 of 1922 tests. The one failure is finding 8. The file then passed 3 of 3 times alone (26/26), and in both runs of the isolated copy. The full suite was not repeated in the repo.
  - Live (serial): 65 files passed, 1 skipped; 420 tests passed, 2 skipped.
  - Demo venue live check (`demo lokal postoji`): passed; the two demo login tests were skipped as instructed.
- CI on 80c199c: verify and e2e green, Deploy smoke green, `sentry-delivery` skipped. Perf (LCP) green on 62013a1.
- E2E and the project's perf test were not run locally (they write to the live database).
- Live database before and after: row counts and checksums identical in all 11 tables; 1 venue, 3 accounts, 13 categories, 46 products, 6 tables, 2 orders, 6 requests, 0 messages, 0 stored files. No test rows left.

## Raw output

### npm run lint
```

> qr-order-easy@0.1.0 lint
> eslint .


C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\cov-live\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\cov-live\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\cov-off\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\cov-off\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f209\cov-demo\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f209\cov-demo\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f209\cov-live\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f209\cov-live\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f209\cov-off\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f209\cov-off\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f220\cov-live\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f220\cov-live\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f220\cov-merged\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f220\cov-merged\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f220\cov-off\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f220\cov-off\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-demo\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-demo\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-live\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-live\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-merged\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-merged\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-off\block-navigation.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

C:\Users\Korisnik\Desktop\QR_Order_Easy\exexutor\QR_Order_Easy\.vitest\f222\cov-off\theme.js
  1:1  warning  Unused eslint-disable directive (no problems were reported)

✖ 24 problems (0 errors, 24 warnings)
  0 errors and 24 warnings potentially fixable with the `--fix` option.

EXIT 0
```

### npm run typecheck
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```

### npm run build (isolated copy, end of output)
```
├ ƒ /admin/poruke
├ ƒ /api/dev/sentry-probe
├ ƒ /api/version
├ ○ /apple-icon.png
├ ƒ /dev/sentry-probe
├ ƒ /dev/sentry-test
├ ƒ /dev/tema
├ ○ /icon.svg
├ ƒ /iskljucen
├   /m/[token]
│ └ ◐ /m/[token]
├ ƒ /m/[token]/orders
├ ƒ /na-cekanju
├ ƒ /nalog
├ ƒ /odbijen
├ ƒ /osoblje
├ ƒ /osoblje/istorija
├ ƒ /osoblje/proizvodi
├ ƒ /osoblje/stolovi
├ ƒ /panel
├ ƒ /panel/kategorije
├ ƒ /panel/podesavanja
├ ƒ /panel/porudzbine
├ ƒ /panel/porudzbine/istorija
├ ƒ /panel/porudzbine/proizvodi
├ ƒ /panel/porudzbine/stolovi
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


real	2m41.913s
user	0m0.260s
sys	0m0.338s
EXIT 0
```

### Unit tests (merged report of all parts, with coverage)
```

 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy

 ❯ tests/unit/AS-079-AS-100-AS-120-F217-guest-screens.test.tsx (26 tests | 1 failed) 2842ms
   ❯ F217 Konobar i Plati (4)
     × test_AS_115_failed_request_shows_error_and_keeps_both_choices 79ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/AS-079-AS-100-AS-120-F217-guest-screens.test.tsx > F217 Konobar i Plati > test_AS_115_failed_request_shows_error_and_keeps_both_choices
Error: expect(element).toBeEnabled()

Received element is not enabled:
  <button
  class="flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[18px] border-[1.5px] border-foreground px-2 py-3 font-bold leading-tight disabled:cursor-default bg-white text-[19px]"
  data-testid="pay-card"
  disabled=""
  type="button"
/>
 ❯ tests/unit/AS-079-AS-100-AS-120-F217-guest-screens.test.tsx:262:44
    260|     click("pay-card");
    261|     await waitFor(() => expect(screen.getByTestId("service-error")).to…
    262|     expect(screen.getByTestId("pay-card")).toBeEnabled();
       |                                            ^
    263|     expect(screen.getByTestId("pay-cash")).toBeEnabled();
    264|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 304 passed | 1 skipped (306)
      Tests  1 failed | 2342 passed | 4 skipped (2347)
   Start at  11:06:59
   Duration  1750.38s (environment 42%, tests 29%, import 14%, setup 13%, worker 1%)
   Per blob  12.11s 820.16s 918.11s

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |      96 |     93.1 |   95.17 |   97.03 |                   
 src/app           |   88.23 |      100 |   85.71 |   88.23 |                   
  not-found.tsx    |      50 |      100 |      50 |      50 | 6-7               
 ...th)/na-cekanju |   94.11 |      100 |   66.66 |    92.3 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.12 |    89.28 |   77.77 |   97.14 |                   
  actions.ts       |   96.29 |    83.33 |      80 |     100 | 25                
  content.tsx      |     100 |     87.5 |     100 |     100 | 12                
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 src/app/admin     |    87.5 |      100 |      75 |    87.5 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...in/lokali/[id] |   82.35 |       80 |      75 |   81.81 |                   
  actions.ts       |   93.33 |      100 |     100 |    93.1 | 54-55             
  page.tsx         |       0 |        0 |       0 |       0 | 11-25             
 ...i/[id]/lozinka |   79.71 |    71.42 |   78.57 |   81.96 |                   
  actions.ts       |     100 |     87.5 |     100 |     100 | 20                
  loading.tsx      |       0 |      100 |       0 |       0 | 5                 
  page.tsx         |       0 |        0 |       0 |       0 | 10-31             
  ...word-form.tsx |     100 |    94.73 |     100 |     100 | 50                
 ...kali/[id]/meni |    62.9 |    46.15 |   71.73 |      65 |                   
  actions.ts       |   61.85 |     40.9 |    72.5 |    64.1 | ...42-143,157-160 
  image-actions.ts |      75 |       75 |     100 |   78.94 | 27-28,39-40       
  page.tsx         |       0 |      100 |       0 |       0 | 8-21              
 ...in/lokali/novi |   86.66 |    81.81 |   77.77 |   89.28 |                   
  actions.ts       |     100 |       60 |     100 |     100 | 14-17             
  ...enue-form.tsx |   91.66 |     91.3 |     100 |     100 | 29,60             
  page.tsx         |       0 |      100 |       0 |       0 | 8-17              
 ...p/admin/poruke |   81.81 |       80 |   71.42 |      80 |                   
  page.tsx         |       0 |        0 |       0 |       0 | 12-18             
 src/app/iskljucen |      70 |      100 |   33.33 |   66.66 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/m/[token] |    86.2 |    93.75 |     100 |   85.18 |                   
  actions.ts       |    86.2 |    93.75 |     100 |   85.18 | 36-37,41-42       
 src/app/nalog     |   93.61 |    90.69 |   84.61 |   93.02 |                   
  content.tsx      |     100 |    76.47 |     100 |     100 | 31-34,46          
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/odbijen   |   66.66 |      100 |   33.33 |    62.5 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/osoblje   |   98.43 |      100 |      95 |   98.27 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...oblje/istorija |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 7                 
 ...blje/proizvodi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 ...soblje/stolovi |       0 |      100 |       0 |       0 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6                 
 src/app/panel     |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...nel/kategorije |   86.36 |    67.85 |   96.15 |   87.83 |                   
  actions.ts       |   82.81 |    61.36 |   95.23 |   84.61 | 33-39,95-99       
  image-action.ts  |   95.65 |    91.66 |     100 |   95.23 | 32                
 ...el/podesavanja |   79.66 |    60.71 |   90.47 |   91.83 |                   
  actions.ts       |   79.31 |    60.71 |      90 |   91.66 | 69-71,84          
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
 src/components    |      95 |       90 |     100 |   94.73 |                   
  ...-switcher.tsx |      95 |       90 |     100 |   94.73 | 22                
 ...mponents/admin |   99.48 |    89.59 |     100 |   99.44 |                   
  admin-nav.tsx    |     100 |       90 |     100 |     100 | 14                
  ...s-section.tsx |     100 |    83.33 |     100 |     100 | 42-43,74-78       
  venue-card.tsx   |     100 |    90.47 |     100 |     100 | 35,59             
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 30                
  ...s-section.tsx |     100 |    87.17 |     100 |     100 | 45,54,111-119     
 ...mponents/guest |      98 |    91.29 |   99.15 |   98.51 |                   
  ...gory-grid.tsx |   97.14 |    83.54 |     100 |   96.58 | 216-219           
  ...gory-icon.tsx |     100 |    83.33 |     100 |     100 | 14                
  decor.tsx        |     100 |    66.66 |     100 |     100 | 11                
  my-orders.tsx    |   98.79 |    88.52 |     100 |     100 | ...12-115,127,201 
  ...e-buttons.tsx |   99.15 |    97.24 |     100 |     100 | 45,54,160         
  ui.tsx           |      75 |       20 |      50 |   85.71 | 15                
 ...nts/guest/cart |   97.43 |    93.75 |     100 |   97.84 |                   
  ...menu-cart.tsx |   97.43 |    93.75 |     100 |   97.84 | 166-167           
 ...onents/landing |     100 |    96.77 |     100 |     100 |                   
  ...animation.tsx |     100 |       95 |     100 |     100 | 21                
  landing-nav.tsx  |     100 |     87.5 |     100 |     100 | 28                
  venue-stage.tsx  |     100 |    93.75 |     100 |     100 | 22                
 ...mponents/panel |   94.78 |    89.74 |   93.01 |    97.2 |                   
  ...s-manager.tsx |    92.3 |     87.5 |   95.34 |   95.73 | ...89,229,310,357 
  ...s-section.tsx |     100 |       90 |     100 |     100 | 32                
  home-summary.tsx |   92.85 |      100 |      50 |    92.3 | 52                
  home-title.tsx   |     100 |    83.33 |     100 |     100 | 11                
  ...ry-fields.tsx |     100 |     87.5 |     100 |     100 | 20,81             
  ...s-manager.tsx |   95.61 |    91.57 |   94.28 |      98 | 254,347           
  ...df-export.tsx |   92.85 |     90.9 |   71.42 |     100 | 42                
  ...f-section.tsx |     100 |       75 |     100 |     100 | 26                
  sidebar.tsx      |    92.3 |    87.09 |   81.81 |   97.87 | 114               
  staff-list.tsx   |   93.61 |    83.33 |   92.85 |   97.56 | 90                
  ...f-section.tsx |     100 |       80 |     100 |     100 | 25-28             
  ...s-manager.tsx |   96.42 |    89.83 |   96.15 |   98.61 | 172               
  ...s-section.tsx |     100 |     87.5 |     100 |     100 | 27                
  ...ory-upload.ts |      65 |    18.18 |   66.66 |   72.22 | 27-34             
  ...ings-form.tsx |      92 |       90 |      85 |    94.2 | 87-89,95          
 ...mponents/staff |   96.87 |    94.17 |   98.11 |   98.89 |                   
  history-list.tsx |   97.91 |    97.43 |     100 |     100 | 40                
  ...r-actions.tsx |   92.22 |    82.92 |   93.33 |   93.67 | 51,81-82,99,158   
  ...ucts-list.tsx |    98.5 |    97.91 |     100 |     100 | 72                
  ...uest-card.tsx |   97.14 |       95 |     100 |     100 | 26                
  staff-nav.tsx    |   95.83 |    95.12 |     100 |     100 | 33,88             
  ...-provider.tsx |   96.66 |    91.94 |   97.22 |   99.61 | 109               
  staff-tables.tsx |    87.5 |      100 |     100 |   85.71 | 17                
  tables-grid.tsx  |     100 |    93.18 |     100 |     100 | 29-38,112         
  time-ago.tsx     |     100 |       90 |     100 |     100 | 20                
 src/lib           |    97.8 |    94.18 |   95.23 |     100 |                   
  ...rt-failure.ts |   93.33 |     92.3 |   66.66 |     100 | 14                
  sentry-scrub.ts  |   97.67 |    88.88 |     100 |     100 | 51,62,73          
  sentry.ts        |     100 |    97.05 |     100 |     100 | 63                
 src/lib/admin     |     100 |    98.23 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.45 |     100 |     100 | 55                
  venues.ts        |     100 |    96.42 |     100 |     100 | 46                
 src/lib/auth      |   98.75 |    96.74 |     100 |   99.09 |                   
  ...e-password.ts |     100 |    93.93 |     100 |     100 | 49-50             
  client-ip.ts     |      96 |       90 |     100 |     100 | 14,17             
  login.ts         |    97.5 |    96.96 |     100 |     100 | 34                
  logout.ts        |   81.81 |      100 |     100 |   81.81 | 14,22             
  ...ster-owner.ts |   97.95 |    91.66 |     100 |   97.61 | 58                
  staff.ts         |     100 |    98.78 |     100 |     100 | 84                
 src/lib/demo      |    96.8 |    93.89 |   96.15 |     100 |                   
  demo-venue.ts    |    96.8 |    93.89 |   96.15 |     100 | ...21,223,271-275 
 src/lib/email     |     100 |    97.87 |     100 |     100 |                   
  contact.ts       |     100 |    96.29 |     100 |     100 | 44                
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |   98.38 |    95.83 |    98.9 |   98.78 |                   
  cart.ts          |     100 |    95.91 |     100 |     100 | 45,55             
  device.ts        |    92.3 |    78.78 |     100 |     100 | 42-46,53-56       
  ...e-variants.ts |      95 |      100 |     100 |   94.11 | 48                
  order-schema.ts  |   96.66 |       95 |     100 |   95.65 | 60                
  t.ts             |      50 |      100 |      50 |      50 | 20                
 src/lib/landing   |   98.91 |    97.22 |     100 |    98.7 |                   
  contact.ts       |   97.72 |    95.65 |     100 |   97.36 | 52                
 src/lib/menu      |   98.98 |    98.41 |     100 |   99.67 |                   
  ...gory-image.ts |   97.18 |    98.57 |     100 |   98.24 | 106               
  ...e-compress.ts |     100 |    95.83 |     100 |     100 | 69                
  image-deps.ts    |   96.87 |    96.15 |     100 |     100 | 38                
  products.ts      |   98.86 |    96.66 |     100 |     100 | 61,96             
 src/lib/orders    |     100 |     90.9 |     100 |     100 |                   
  status.ts        |     100 |     90.9 |     100 |     100 | 44                
 src/lib/panel     |     100 |    94.73 |     100 |     100 |                   
  active-count.ts  |     100 |       75 |     100 |     100 | 11                
  nav.ts           |     100 |    83.33 |     100 |     100 | 24                
 src/lib/qr        |    91.5 |    92.85 |    91.3 |   93.07 |                   
  logo.ts          |   78.72 |    93.87 |   66.66 |   75.67 | 25-34             
  pdf.ts           |   96.29 |    89.65 |     100 |     100 | 63,70             
  token.ts         |     100 |    94.44 |     100 |     100 | 25                
 src/lib/sound     |   98.44 |    93.97 |   95.83 |   99.09 |                   
  engine.ts        |   98.91 |    93.22 |   94.44 |   98.75 | 140               
  settings.ts      |      96 |    94.44 |     100 |     100 | 43                
 src/lib/staff     |   98.97 |    94.04 |     100 |     100 |                   
  history.ts       |     100 |    83.33 |     100 |     100 | 52                
  identity.ts      |   85.71 |       75 |     100 |     100 | 13-14             
  nav.ts           |     100 |    85.71 |     100 |     100 | 20                
  orders.ts        |     100 |    93.47 |     100 |     100 | 73,99             
  ...st-actions.ts |     100 |    91.66 |     100 |     100 | 38                
  requests.ts      |   97.29 |    88.88 |     100 |     100 | 26,99             
  tables.ts        |     100 |    88.88 |     100 |     100 | 49                
 src/lib/storage   |     100 |    97.67 |     100 |     100 |                   
  image-cleanup.ts |     100 |       95 |     100 |     100 | 53                
 src/lib/supabase  |    98.7 |       95 |     100 |   98.43 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 773               
  route-guard.ts   |     100 |     92.3 |     100 |     100 | 13                
  session.ts       |     100 |    95.65 |     100 |     100 | 44                
 src/lib/venue     |    98.4 |    98.16 |    91.3 |     100 |                   
  logo-client.ts   |     100 |    96.55 |     100 |     100 | 26                
  settings.ts      |      98 |    98.75 |   90.47 |     100 | 177               
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 96% ( 6131/6386 )
Branches     : 93.1% ( 4305/4624 )
Functions    : 95.17% ( 1478/1553 )
Lines        : 97.03% ( 5205/5364 )
================================================================================
EXIT 1
```

---

# Earlier passes (history)

# M9 scrutiny, pass 2: Završno (demo, testovi, brzina, objava)

- Date: 2026-12-25. HEAD reviewed: 99bd1e6 (code identical to 873ea14; the later commit changes only `missions/`).
- Method: 31 read-only reviewers, one per M9 feature (F086-F091, F112, F124, F126, F132, F133, F139, F155, F168, F178, F186-F201). Each got only assertion text and touched files, no handoffs. The validator re-read the code behind the major findings and measured three of them.
- Pass 1 is in git history (this file at 99bd1e6).

## Overall verdict: FAIL

- **AS-119 is not met** for a supported menu: when the first category has no image, LCP is about 5.8 s against a 3 s limit (measured).
- **Security blocker outside the assertions:** when a login hits a server error, the typed password and username go to Sentry in plain text (reproduced on a local production build).
- The other 47 assertions pass; 3 of them are fragile (major): AS-111, AS-122, AS-167.

## Changes since pass 1

| Pass 1 item | Status now |
|---|---|
| FU-1 cleanup script could delete real venues | Fixed (F195). A venue with a real or unknown owner is never selected; `--delete` needs a tag or ids, a project confirmation and a maximum. Remaining gap: `--venues` accepts any ownerless venue. |
| FU-2 broad throttle purge | Fixed (F195). Test domains only, rows under 1 day, opt-in on non-local databases. |
| FU-3 AS-167 evidence, deploy smoke | Mostly fixed (F196). Deploy smoke is real and green on 873ea14. The user confirmed both probe events in the Sentry UI on 2026-12-24. The automatic `sentry-delivery` job is still **skipped** because its GitHub secrets/variables are missing. |
| FU-4 demo seed | Fixed (F197). Minor repair gaps remain. |
| FU-5 LCP check | Test is now strict (F198, F201), but it measures only one favourable menu. See AS-119. |
| FU-6 auth/session | Fixed (F199). Public signup is off and the AS-144 live test now runs and passes. |
| FU-7 robustness | Partly fixed (F200). The guest poll timeout does not work in the real Next runtime (see AS-111). |
| FU-8 product decisions | Answered by the user: a lapsed paid plan keeps access; re-enabling gives a fresh 30-day trial. |

## Validator experiments

Run on an isolated copy of HEAD in a temp folder: production build, fake keys, a mock Supabase and a mock Sentry collector on 127.0.0.1. Nothing touched production.

1. **LCP.** Same throttling as the project's test (562.5 ms, about 1.5 Mbit/s, CPU 4x, Pixel 7, HTTP/2 proxy), new image paths for every sample, 4 samples each:

   | Menu | LCP (ms) |
   |---|---|
   | First category has an image, no logo (what the project test seeds) | 2728, 2700, 2692, 2704 |
   | Same, plus a flat 1600 px logo (38 KB) | 2900, 2896, 2916, 2908 |
   | Same, plus a photo logo (350 KB) | 3068, 3052, 3060, 3060 |
   | First category without an image | **5844, 5952, 5752, 5728** |

   Limits: localhost, not Vercel; a mock database with 30 ms delay; generated images. The first row is a control and is consistent with the project's own local figure.
2. **Sentry request bodies.** The mock database returned errors and the real login form was submitted in a browser. Two Sentry events were sent and both had the typed password and username in `request.data`, plus the client IP. Not tested on Vercel.
3. **Hung guest poll.** One "Moje porudžbine" request was left unanswered. No further poll was sent in the next 37 s, and a waiter call made afterwards was not sent within 13 s. In the control run (nothing hung) polls continued and the waiter call was sent.

## Assertions

| AS | Verdict | Severity | Reason |
|---|---|---|---|
| AS-013 | PASS | minor | Real submit e2e checks confirmation and stored row. The per-contact limit is bypassable by rotating IPs or reformatting the phone number. |
| AS-015 | PASS | minor | Recipient and content are tested inside `sendContactEmail`. No test covers the link from `submitContact` to the default sender, so a no-op there would go unnoticed. |
| AS-020 | PASS | - | e2e checks body luminance and CTA hue. |
| AS-024 | PASS | - | Exact ordered field list is asserted. |
| AS-030 | PASS | - | Live login test by username and by email. |
| AS-032 | PASS | minor | Same result for unknown user and wrong password, and the username-email leak is closed. Cost: one IP now gets 10 + 10 guesses per account (username and email) per 15 min; the 50-per-IP cap holds. |
| AS-035 | PASS | minor | e2e logs out and reopens /admin; a real-client test covers a failed sign-out. During a full auth outage the proxy redirects the logout POST before `logout()` runs, so cookies may survive. |
| AS-036 | PASS | minor | Proxy, matcher and walker tests; verified live (307 for /panel, /admin, /osoblje, /nalog). `/%61dmin/x.png` skips the proxy matcher; page guards still protect it. |
| AS-037 | PASS | minor | Every admin page is guarded. The wrong-role HTML test covers 3 admin routes, not /admin/poruke or /admin/lokali/[id]. |
| AS-038 | PASS | - | e2e requests all owner routes as staff, with owner controls. |
| AS-040 | PASS | minor | e2e proves new password, old password and session revocation. The `role = owner` filter is untested; `session_alive` is live-tested on `categories` and storage only. |
| AS-041 | PASS | minor | Cards and batching tested. Nothing tests that `?page=` reaches the list, so venues past the 24th depend on untested wiring. |
| AS-043 | PASS | - | e2e approves through the UI and the owner then works in the panel. |
| AS-044 | PASS | - | Exact end instants asserted, including DST. |
| AS-046 | PASS | minor | Disable writes only status. Orders, staff and stats are not asserted after a disable. |
| AS-047 | PASS | - | UI and RPC both refuse. A replayed key after a disable returns the old order, on purpose and tested. |
| AS-048 | PASS | - | Same QR token opened before, during and after disable. |
| AS-049 | PASS | - | Badge and paid-until date checked through the UI. |
| AS-053 | PASS | - | Day +7 included, day +8 excluded. |
| AS-056 | PASS | minor | Folding "dj" to "d" makes some real substrings miss ("jok" does not find "Djokovic"). |
| AS-057 | PASS | minor | Exact own-order list with a real JWT; the CI mutation run weakens `orders_select` and the test must fail. `order_items` reads have no mutation proof. |
| AS-060 | PASS | - | Anon gets error 42501, with a service-key control. |
| AS-067 | PASS | minor | Real upload e2e. If the confirm answer is lost after the DB write, the client deletes the image the DB now points to (category-image-client.ts, `catch`). |
| AS-068 | PASS | - | e2e checks click, DB value and image load. |
| AS-070 | PASS | - | e2e creates through the UI and checks all four fields. |
| AS-088 | PASS | minor | The click test does not decode the downloaded image. Cyrillic table names collapse to the same file name. |
| AS-092 | PASS | - | UI message and RPC refusal both tested. |
| AS-098 | PASS | - | Real image bytes and colour checked, plus the pre-hydration failure case. |
| AS-111 | PASS | major | Live status works. If one request hangs, all later polls, orders and waiter calls wait behind it (experiment 3). The F200 timeout test mocks the action, so it cannot see this. |
| AS-113 | PASS | minor | Device filter tested live and in two browsers. If the guest's own table is deleted, the list goes empty. |
| AS-116 | PASS | minor | The e2e language scan covers only the category view, not cart, orders or payment. |
| AS-119 | **FAIL** | **blocker** | Measured 5.7-6.0 s when the first category has no image, and about 3.06 s with a photo logo. Only card 1 gets priority (`index === 0`); all other images wait for page load. The perf test seeds neither case, so it stays green. |
| AS-122 | PASS | major | e2e proves under 2 s. When the channel is `CLOSED` after connecting, nothing resubscribes: orders arrive only by the 30 s poll until reload (a warning is shown). Confirmed in code; the trigger was not reproduced. |
| AS-127 | PASS | - | Survives reload in e2e. |
| AS-128 | PASS | - | Off, on and suspended states tested. |
| AS-133 | PASS | minor | Table and kind in e2e; sound only with a mocked engine. |
| AS-144 | PASS | - | Unique citext column, race handled, and the public-signup live test ran and passed. |
| AS-150 | PASS | minor | Exact lists for all periods. A product renamed mid-period splits into two rows. |
| AS-153 | PASS | - | Exact buckets, older than 7 days included. |
| AS-156 | PASS | minor | Real upload, replace, remove. logo-client.ts deletes the new file on any `ok:false`, including "write may have committed", which defeats the F200 server guard. |
| AS-161 | PASS | minor | e2e proves new works, old fails, other session revoked. If revoking fails, the user is told the change failed although it succeeded, and Sentry gets nothing. |
| AS-164 | PASS | minor | Live test passed: menu, tables, both logins. Re-seeding cannot repair a changed password or a disabled demo, and does not warn. |
| AS-165 | PASS | minor | Lines 96.46%, branches 92.89%, functions 93.93%, statements 95.47%. The guest page and `guest/fetch.ts` are excluded although a test already runs them. |
| AS-166 | PASS | - | Full flow through the UI, required on two CI projects. |
| AS-167 | PASS | major | Uncaught errors are wired and the user saw both probe events in Sentry. Fragile: login outages, auth/DB failures in `getVenueAccess` and the proxy, and statistics failures are handled without any report. The automatic delivery check is skipped in CI. |
| AS-168 | PASS | - | Production `/api/version` = 873ea14 = origin/main; Deploy smoke green on that commit; price shows "20 €". |
| AS-169 | PASS | - | Lint 0, typecheck 0, `test_AS_169_build_passes` passed, CI green on 873ea14. |
| AS-182 | PASS | minor | All four active statuses refused on the real DB, message shown. No test ties the app's SQLSTATE constant to the database value. |

AS-167 note: two reviewers voted FAIL because of the silent handled errors. I kept PASS because uncaught errors are captured and delivery is confirmed; the silent paths are the reason for "major".

## Findings that need action

1. **Blocker, security (reproduced locally): passwords go to Sentry.** `src/lib/sentry.ts:24` relies on `sendDefaultPii: false`, which the installed SDK 11.27 ignores. Request bodies are captured by default. Any reported error during login, and by the same path registration, password change or reset, can carry the password. `AS-167.test.ts` asserts the dead option, so it stays green. Whether Vercel behaves the same, and whether past events contain passwords, is unknown.
2. **Blocker, AS-119:** `category-grid.tsx`, `priority={index === 0}` and `deferred={index > 0 && !pageLoaded}`; also `logo-image.tsx`, a plain full-size `<img>` shown 48 px high.
3. **Major, AS-111 and ordering:** `my-orders.tsx` clears `busy` after 10 s but cannot cancel the server action. Next 16.5.1 runs server actions one at a time.
4. **Major, AS-122:** `staff-orders-provider.tsx`, `onState` handles `CLOSED` with a label only.
5. **Major, AS-167:** silent failures in `src/lib/auth/login.ts` (thrown and 5xx), `src/lib/auth/venue-access.server.ts`, `src/lib/supabase/session.ts`, `src/lib/stats/owner-load.ts`, `src/lib/panel/home-summary.ts`.
6. **Minor, data loss on a lost answer:** category image and logo clients (AS-067, AS-156).
7. **Minor, safety:** `ci-rls-mutation.sh` checks only `DB_URL`, but its vitest runs use `NEXT_PUBLIC_SUPABASE_URL`; run by hand with this `.env`, tests would write to production. `AS-034.spec.ts` creates a superadmin with a password written in the repo, ignores cleanup errors, and local runs use production.
8. **Minor, test flakiness:** two tests failed under load (see below).

## Recommended follow-up features

**FU-A (blocker, security): stop sending request bodies to Sentry.** Replace the dead `sendDefaultPii` with the SDK's current data-collection options (`dataCollection` with user info off and no HTTP bodies; check the exact shape in the installed types), and also strip `request.data`, cookies and IP in `beforeSend`/`beforeSendTransaction` for server, edge and browser. Add a test that submits a login with a failing backend to a production build with a local fake Sentry endpoint and asserts that neither password nor identifier appears in any event. Afterwards someone with Sentry access should search existing events from `/prijava`, `/registracija`, `/nalog` and the admin password page for `request.data`, delete them, and change any exposed password.

**FU-B (blocker, AS-119): fast first screen for every normal menu.** Give priority to the first visible category that has an image, and do not make above-the-fold images wait for page load when card 1 has none or its image fails. Serve the logo through next/image at its displayed size with low priority. Extend the perf test to three seeded menus: current one, first category without an image, and a venue with a 1600 px photo logo; all must stay under 3 s at the worst sample. Add `src/lib/menu/**`, `src/lib/guest/**`, `src/app/globals.css`, `package.json`, the lockfile and `supabase/migrations/**` to the `perf.yml` path filter.

**FU-C (major, AS-111): a hung poll must not block the guest.** Move the order-status poll from a server action to a GET route handler fetched with an AbortController timeout, so it leaves the action queue and is really cancelled. Keep the token and device checks. Add an e2e that never answers one poll and asserts that polling resumes and that an order or waiter call still goes out.

**FU-D (major, AS-122): resubscribe after the channel closes.** On `CLOSED` or a persistent error while mounted, remove the channel and subscribe again with the existing backoff; do the same after sign-in following a sign-out, and reload the list. Consider the `postgres_changes` `wait` option so "connected" means events are flowing. Add a unit test for CLOSED after connected.

**FU-E (major, AS-167): report handled infrastructure failures.** Send thrown and 5xx login errors, `getVenueAccess` query errors, non-auth proxy session errors and statistics load failures to Sentry, without personal data and without reporting ordinary logged-out visitors. Test each path. Tag browser events with the right environment on previews. Do this after FU-A. Setting the missing GitHub secrets/variables for `sentry-delivery` needs the user.

**FU-F (minor): never delete an image the database may reference.** In both upload clients, delete only on definite validation refusals; on a lost or generic answer, leave the file for the server sweep. Give category images the same sweep as logos. Replace the test that locks in deletion on a thrown confirm.

**FU-G (minor): safety and test hygiene.**
- Refuse to run `ci-rls-mutation.sh` unless `NEXT_PUBLIC_SUPABASE_URL` is also local.
- Generate a random superadmin password in e2e tests and fail loudly when cleanup fails.
- Refuse ownerless venues in `--venues` unless their name looks like a test.
- Raise the 1 s `waitFor` in `AS-185-logo-notice.test.tsx`; make `mkVenue` in `AS-062-schema.test.ts` report its error.
- In the CI Playwright install, wait for the dpkg lock and run the timeout under sudo; run `ci-playwright-install.test.mjs` in CI.
- Report a password change separately from a failed session revocation.
- Add tests for `submitContact` to the default sender, and for `?page=` in the venue list.

## Test run

- `npm run lint`: exit 0. `npm run typecheck`: exit 0.
- `npm test`, split into offline files (3 workers) and 61 live files (serial), blobs merged with coverage: **275 of 278 files passed, 2 failed, 1 skipped; 2037 tests passed, 2 failed, 2 skipped.** Coverage is above 90 on all four metrics. The run as a whole exited 1.
- The two failures, both under load from the parallel run and the reviewers:
  - `AS-185-logo-notice` (1 s `waitFor` expired after 1.4 s)
  - `AS-062-schema` `anon_cannot_read_venues` (creating the test venue returned no row after 10 s; the test hides the reason)
- Both files were then run alone 3 times: 11/11 passed each time. I did not repeat the full suite.
- Skipped: the local-only demo re-seed test and the throttle purge test. Both are intentionally off against production and run in CI.
- CI on 873ea14: verify and e2e green. Two of the three CI runs before it (55d3638, e872b18) failed.
- E2E and the project's perf test were not run locally (they write to the live DB). Perf (LCP) is green in CI on 55d3638.
- Production after the run: 1 venue ("Caffe Bar Demo"), 3 accounts, 0 orders, 0 contact messages, 0 leftover test rows. Storage was not checked.

## Raw output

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

### npm test (merged report of both parts, with coverage)
```
RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy

 ❯ tests/unit/AS-185-logo-notice.test.tsx (5 tests | 1 failed) 4728ms
   ❯ AS-185 obavijest o logou koji nije ugrađen (3)
     × test_AS_185_logo_fetch_failure_shows_owner_notice_reports_to_sentry_and_still_downloads_pdf 1418ms
 ❯ tests/unit/AS-062-schema.test.ts (6 tests | 1 failed) 30161ms
   ❯ AS-062 neprijavljen korisnik ne čita profile i lokale (živa baza) (6)
     × test_AS_062_anon_cannot_read_venues 10028ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/AS-185-logo-notice.test.tsx > AS-185 obavijest o logou koji nije ugrađen > test_AS_185_logo_fetch_failure_shows_owner_notice_reports_to_sentry_and_still_downloads_pdf
AssertionError: expected "click" to be called at least once

Ignored nodes: comments, script, style
<html>
  <head />
  <body>
    <div>
      <section
        class="mt-6 flex flex-col gap-2"
        data-testid="qr-pdf-export"
      >
        <h2
          class="text-lg font-medium"
        >
          PDF za štampu
        </h2>
        <label
          class="text-sm"
          for="qr-pdf-text"
        >
          Tekst na kartici
        </label>
        <div
          class="flex flex-wrap items-start gap-2"
        >
          <input
            class="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 max-w-xs"
            data-slot="input"
            data-testid="qr-pdf-text"
            id="qr-pdf-text"
            value="Skeniraj i poruči"
          />
          <button
            class="group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2"
            data-disabled=""
            data-slot="button"
            data-testid="qr-pdf-download"
            disabled=""
            tabindex="0"
            type="button"
          >
            Preuzmi PDF
          </button>
        </div>
      </section>
    </div>
  </body>
</html>
 ❯ tests/unit/AS-185-logo-notice.test.tsx:49:39
     47|     setup(LOGO);
     48|     fireEvent.click(screen.getByTestId("qr-pdf-download"));
     49|     await waitFor(() => expect(click).toHaveBeenCalled());
       |                                       ^
     50|     expect(await screen.findByTestId("qr-pdf-logo-notice")).toHaveText…
     51|     expect(captureMessage).toHaveBeenCalledTimes(1);
 ❯ runWithExpensiveErrorDiagnosticsDisabled node_modules/@testing-library/dom/dist/config.js:47:12
 ❯ checkCallback node_modules/@testing-library/dom/dist/wait-for.js:124:77
 ❯ Timeout.checkRealTimersCallback node_modules/@testing-library/dom/dist/wait-for.js:118:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  tests/unit/AS-062-schema.test.ts > AS-062 neprijavljen korisnik ne čita profile i lokale (živa baza) > test_AS_062_anon_cannot_read_venues
TypeError: Cannot read properties of null (reading 'id')
 ❯ tests/unit/AS-062-schema.test.ts:69:68
     67|     // F200: aktivan lokal, inače bi prazan rezultat mogao doći samo o…
     68|     const venue = (await mkVenue({ status: "active" })).data!;
     69|     expect((await admin.from("venues").select("id").eq("id", venue.id)…
       |                                                                    ^
     70|     const { data } = await anon.from("venues").select("*");
     71|     expect(data ?? []).toHaveLength(0);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


 Test Files  2 failed | 275 passed | 1 skipped (278)
      Tests  2 failed | 2037 passed | 2 skipped (2041)
   Start at  13:08:18
   Duration  1390.32s (environment 36%, tests 36%, import 13%, setup 13%, worker 1%)
   Per blob  662.95s 727.37s

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.47 |    92.89 |   93.93 |   96.46 |                   
 src/app           |   88.88 |      100 |   85.71 |   88.88 |                   
  not-found.tsx    |      50 |      100 |      50 |      50 | 5-6               
 ...th)/na-cekanju |   94.11 |      100 |   66.66 |    92.3 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.12 |    89.28 |   77.77 |   97.14 |                   
  actions.ts       |   96.29 |    83.33 |      80 |     100 | 25                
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
 src/app/m/[token] |   90.69 |       95 |     100 |      90 |                   
  actions.ts       |   90.69 |       95 |     100 |      90 | 40-41,45-46       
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
 ...el/podesavanja |    80.7 |    61.53 |   90.47 |   91.66 |                   
  actions.ts       |   80.35 |    61.53 |      90 |   91.48 | 67-69,82          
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
 ...mponents/guest |   97.84 |    90.71 |     100 |   98.32 |                   
  ...gory-grid.tsx |   96.34 |    82.35 |     100 |   96.05 | 133-135           
  my-orders.tsx    |   98.43 |    83.67 |     100 |     100 | ...-79,91,160-164 
  ...e-buttons.tsx |   98.14 |    95.65 |     100 |   98.88 | 43                
 ...nts/guest/cart |   94.39 |    91.93 |    92.1 |   94.38 |                   
  ...menu-cart.tsx |   94.39 |    91.93 |    92.1 |   94.38 | ...37,195,222-223 
 ...onents/landing |     100 |    86.66 |     100 |     100 |                   
  ...animation.tsx |     100 |     62.5 |     100 |     100 | 14-39             
 ...mponents/panel |   94.33 |    90.16 |   92.13 |   96.89 |                   
  ...s-manager.tsx |   91.19 |    85.32 |   94.28 |   95.17 | ...62,202,264,297 
  ...ies-panel.tsx |   72.72 |        0 |   83.33 |      80 | 31-32             
  ...s-section.tsx |     100 |       90 |     100 |     100 | 30                
  home-summary.tsx |   91.66 |      100 |      50 |    90.9 | 48                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   92.85 |       80 |   71.42 |     100 | 40-79             
  ...f-section.tsx |     100 |    83.33 |     100 |     100 | 26                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  staff-list.tsx   |   93.61 |    83.33 |   92.85 |   97.56 | 89                
  ...f-section.tsx |     100 |       80 |     100 |     100 | 23-26             
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
  ...ings-form.tsx |    91.3 |    89.55 |      85 |   93.65 | 77-79,85          
 ...mponents/staff |   97.04 |    94.17 |   97.95 |   98.72 |                   
  history-list.tsx |   97.91 |    97.43 |     100 |     100 | 39                
  ...r-actions.tsx |   92.22 |    82.92 |   93.33 |   93.67 | 50,80-81,98,157   
  ...ucts-list.tsx |    98.5 |    97.72 |     100 |     100 | 71                
  ...uest-card.tsx |   97.14 |    94.44 |     100 |     100 | 24                
  ...-provider.tsx |    97.1 |    93.02 |   96.96 |   99.53 | 107               
  staff-tables.tsx |    87.5 |      100 |     100 |   85.71 | 17                
  tables-grid.tsx  |     100 |    93.18 |     100 |     100 | 27-36,103         
  time-ago.tsx     |     100 |    88.88 |     100 |     100 | 20                
 src/lib           |     100 |    95.34 |     100 |     100 |                   
  sentry.ts        |     100 |    93.54 |     100 |     100 | 42,51             
 src/lib/admin     |     100 |    98.23 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.45 |     100 |     100 | 55                
  venues.ts        |     100 |    96.42 |     100 |     100 | 46                
 src/lib/auth      |   98.46 |    96.03 |     100 |   99.06 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  client-ip.ts     |      96 |       90 |     100 |     100 | 14,17             
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  logout.ts        |   81.81 |      100 |     100 |   81.81 | 14,22             
  ...ster-owner.ts |   97.95 |    91.66 |     100 |   97.61 | 58                
  staff.ts         |     100 |    98.78 |     100 |     100 | 84                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/demo      |    96.8 |    93.89 |   96.15 |     100 |                   
  demo-venue.ts    |    96.8 |    93.89 |   96.15 |     100 | ...76,178,226-230 
 src/lib/email     |     100 |    95.74 |     100 |     100 |                   
  contact.ts       |     100 |    92.59 |     100 |     100 | 31,44             
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |   98.41 |    94.58 |   98.64 |   98.99 |                   
  cart.ts          |     100 |    93.87 |     100 |     100 | 45,55,137         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order-schema.ts  |   96.66 |       95 |     100 |   95.65 | 60                
  t.ts             |      50 |      100 |      50 |      50 | 20                
 src/lib/landing   |    98.5 |    96.96 |     100 |   98.18 |                   
  contact.ts       |   97.72 |    95.65 |     100 |   97.36 | 52                
 src/lib/menu      |   98.53 |    97.44 |     100 |     100 |                   
  ...gory-image.ts |   98.11 |    98.41 |     100 |     100 | 21                
  gallery.ts       |   92.85 |    85.71 |     100 |     100 | 32                
  ...e-compress.ts |     100 |    95.83 |     100 |     100 | 69                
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
 src/lib/supabase  |    97.1 |    96.87 |   95.83 |   96.66 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 767               
  route-guard.ts   |     100 |     92.3 |     100 |     100 | 13                
  session.ts       |   97.05 |      100 |    87.5 |   96.55 | 14                
 src/lib/venue     |    98.4 |    97.43 |   88.23 |     100 |                   
  logo-client.ts   |     100 |    96.29 |     100 |     100 | 25                
  settings.ts      |      98 |    97.77 |   86.66 |     100 | 146,168           
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.47% ( 5249/5498 )
Branches     : 92.89% ( 3619/3896 )
Functions    : 93.93% ( 1223/1302 )
Lines        : 96.46% ( 4448/4611 )
================================================================================
EXIT 1
```

### Re-run of the two failed files (third of three)
```
RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy


 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  13:09:20
   Duration  15.41s (tests 55%, environment 19%, import 15%, setup 9%, transform 1%)

    Isolate  2 workers spawned · ~1.81s startup each (spawn + environment, per file)
             at least ~1.81s faster with isolate: false — reuses workers across files instead of one per file
```
