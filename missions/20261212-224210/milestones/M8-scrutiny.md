# M8 Scrutiny — Landing stranica (2. prolaz)

- Date: 2026-12-23
- HEAD reviewed: 91ae04f (main). Code changes since pass 1 (7ecc13f): 05d18c2 (F181), c1855db (F182), bd6179b (F183), 783ed0f (F184). No other M8 source file changed, so findings for F074–F085, F105, F179 and F180 carry over from pass 1 unless noted.
- Features: F074, F075, F076, F077, F078, F079, F080, F081, F180, F181, F182, F183, F184, F082, F083, F084, F085, F105, F179
- Method: 4 parallel read-only reviewers, one each for F181, F182, F183 and F184. Each got only the assertion text and the touched files, with no handoffs. The validator re-checked key claims against code and the public GitHub Actions API (jobs and annotations for runs 51375894108 and 51379377574). Lint and typecheck were run once each. The full vitest suite was run once, after the reviewers had finished. E2E was not run locally (it uses the live DB). CI e2e results were read through the GitHub API instead.

## Previous pass
Pass 1 (HEAD 7ecc13f) was **FAIL**:
- AS-015 failed: no delivery signal and a silent `not_configured`.
- AS-017 failed: the e2e was vacuous (`if (count()>0)`).
- Major fragility: AS-013, AS-014, AS-018, AS-019.
- CI retry defect in F179.
- Follow-ups: FU-1→F181, FU-2→F182, FU-3→F183, FU-4→F184. FU-5 moved to F178 (M9) and FU-6 to F124.

## Verdict: PASS for all 26 assertions, with 1 major CI defect still open (FU-4 retry part not fixed)
- Every assertion now has evidence that would break if the behaviour broke.
- The pass-1 FAILs (AS-015, AS-017) are fixed, and so are the AS-013/014/018/019 fragilities.
- **One part of FU-4 is NOT fixed.** Raising the step `timeout-minutes` to 22 did not make the Playwright install retry actually retry. Proof: CI run 51375894108 (783ed0f, the F184 commit itself), job `verify`. Step "Install Playwright system deps (cache hit)" ran 16:05:10→16:15:10, exactly 10:00, and failed. There is no "Attempt 1 failed" warning or "Final attempt failed" error annotation, and no second attempt, even though 12 minutes of step budget were left.
- This causes false-red CI, not false-green. No assertion's evidence depends on it, so it is reported as major and not as a blocker. The orchestrator must schedule FU-A.

## Pass-1 follow-ups: fixed?

| FU | Status | Evidence |
|---|---|---|
| FU-1 (AS-015) | FIXED | `submitContact` reads the notify result. Any `ok:false` goes to `Sentry.captureMessage("contact email not delivered", tags area/reason)` with no personal data (src/lib/landing/contact.ts:79-82). The Resend call races a 5 s timeout and the timer is cleared in `finally` (src/lib/email/contact.ts:33-42). There is a production startup env check (src/lib/email/env-check.ts, called from src/instrumentation.ts:6-8). The resend.dev limitation is documented in tech-decisions.md. A real send was done (Resend id 01a2a34b-…, status sent, recorded in tech-decisions.md). Unit tests assert Sentry on not_configured/send_failed, assert no Sentry on ok, and use fake timers for the timeout. Test senders (`test-…@example.invalid`) never get real mail. |
| FU-2 (AS-017/018/019) | FIXED | `normalizeInstagram` and the stricter `phoneDigits` are in src/config/site.ts:16-36. The e2e has hard assertions (visible, exact href, `target=_blank`, `rel` noopener) with values fixed in playwright.config.ts webServer.env. In CI, `reuseExistingServer` is false, `npm run dev` is used and no PLAYWRIGHT_BASE_URL is set, so those values reach the server. Removing normalisation would fail the exact-href checks. Unit cases cover `@handle`, `00387…` and `061…`. There is a production env check for the social vars. |
| FU-3 (AS-013/014) | FIXED | Values are returned on validation, throttle and exception errors (src/app/(marketing)/actions.ts:14-25) and used as `defaultValue` (contact-form.tsx). The honeypot is not echoed. The real-submit e2e (tests/e2e/AS-013-AS-014-contact-submit.spec.ts) relies on `noValidate`, so the server round-trip and React reset really happen. It checks the error next to the empty field, that the other fields keep their values, and the confirmation plus the DB row, then cleans up the row and the throttle row. CI has SUPABASE_SECRET_KEY (ci-supabase-env.sh), so the spec runs there and is not skipped. |
| FU-4 (CI) | PARTIAL | The 9 landing specs were added to REQUIRED_SPECS with correct names and `min` values no higher than the actual test counts (desktop-chromium only), and the `{min, projects}` path is unit-tested both ways. **The retry is still ineffective; see FU-A.** |

## Assertions

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-001 | PASS | — | Unchanged since pass 1. e2e checks the h1 and that the register CTA is in the viewport. The spec is now in REQUIRED_SPECS. |
| AS-002 | PASS | minor | Unchanged. Locale comes from the cookie and the e2e checks `lang` with no cookie. The unit "accept_language" test never sends the header (moved to F178). |
| AS-003 | PASS | minor | Unchanged. The e2e checks only 2 strings after the switch (FU-5 → F178). |
| AS-004 | PASS | minor | Unchanged. The e2e reload keeps `lang="en"`. |
| AS-005 | PASS | minor | Unchanged. The steps are invisible without JS (F178). |
| AS-006 | PASS | minor | Unchanged. |
| AS-007 | PASS | minor | Unchanged. The heading is generic and the section is last on the page (F178). |
| AS-008 | PASS | — | Unchanged. |
| AS-009 | PASS | minor | Unchanged. Covered inside the required AS-008 FAQ spec, which checks the `open` attribute, not visibility. |
| AS-010 | PASS | minor | Unchanged. The price env value is not validated (F178). |
| AS-011 | PASS | — | Unchanged. TRIAL_DAYS is the same constant used for venue creation. |
| AS-012 | PASS | minor | Unchanged. |
| AS-013 | PASS | minor | A real browser submit stores the row and shows `contact-success`, and the form disappears (e2e). The confirmation only appears after a successful insert (the honeypot fake success is by design). Remaining issues: the form unit test still mocks `useActionState`, and the new spec is not in REQUIRED_SPECS, so deleting it would go unnoticed. |
| AS-014 | PASS | minor | The e2e submits with "Ime" empty. The server error "Unesite ime" appears with `aria-invalid` and the other 3 fields keep their values. Removing the `defaultValue` would fail the test. Only the first invalid field is reported per round trip (UX). No e2e covers a second consecutive error or a throttle error. |
| AS-015 | PASS | minor | See FU-1. Open issues: (a) `skipped_test_data` also fires the level-error "not delivered" Sentry event in `submitContact`, so test traffic on a Sentry-enabled server pollutes the alert. This contradicts the comment at src/lib/email/contact.ts:25 and is untested. (b) A timeout is reported as a generic exception, not as "timeout". (c) The timeout test does not assert Sentry or a lower bound, and does not restore real timers in `finally`. (d) The env-check Sentry call and the `register()` wiring are not asserted, and that test depends on run order. Delivery is proven by one real send, but only to the Resend account owner until a domain is verified (end-of-mission checklist). |
| AS-016 | PASS | minor | Unchanged logic. Insert first, then the email inside its own try/catch, so a stored message can never become an error response, and the timeout now bounds the wait. The live test proves the row is stored and superadmin-only. |
| AS-017 | PASS | minor | See FU-2. Edge cases: reserved paths (`instagram.com/explore`, `/reels`, `/accounts`) become fake profile links, and handles with a leading or trailing dot are accepted. |
| AS-018 | PASS | minor | `+387 (0)61 123 456` becomes `387061123456`, a well-formed but wrong number, so the button is published. There is no minimum digit count (`+1` is accepted), despite the comment at site.ts:14. The production env check only tests whether a value is present, so a set but invalid value hides the button with no warning. |
| AS-019 | PASS | minor | Same phone edge cases as AS-018. There is no fallback on a desktop without Viber. |
| AS-020 | PASS | — | Unchanged. The dark theme is forced and the e2e measures luminance and hue. AS-020.spec.ts and the responsive spec are now in REQUIRED_SPECS. The CI retry defect (FU-A) is about reliability and does not affect this evidence. |
| AS-021 | PASS | minor | Unchanged. The scan scope is narrow (FU-5 → F178). |
| AS-022 | PASS | minor | Unchanged. REQUIRED_SPECS `min: 4` for a spec with 11 tests, so 7 tests could disappear unnoticed. |
| AS-023 | PASS | — | Unchanged. |
| AS-055 | PASS | minor | Unchanged. The staff role is not in the live negative test (F178). |
| AS-189 | PASS | — | Unchanged. The four fields are stored and the kept values cover all four. |

Count: 26 PASS (0 major-fragile), 0 FAIL, 0 INCONCLUSIVE.

## Feature-level notes
- **F184 / F179 (CI), MAJOR, open.**
  - nick-fields/retry v4 handles a timeout with `tree-kill` and no callback. `npx playwright install-deps` runs `sudo apt-get …`, and the runner user cannot signal root apt processes (EPERM). That error is rethrown and uncaught, so the action process exits at the timeout and the retry loop never runs.
  - This mechanism comes from the reviewer reading the action's source. It fits the observed facts: exactly 10:00, no retry annotations, and failure with 12 minutes of budget left. It is not confirmed from the job log, which needs authentication.
  - The cache-miss step (`install --with-deps`) has the same exposure.
  - The handoff saw this run fail and called it transient. A green re-run proves nothing about the retry.
- **F181:** Importing `scripts/test-data-rules.mjs` into server code is safe: `allowJs` is on and the module has no imports. The deep relative path is brittle. The `notify` result is typed `unknown` and cast, so the compiler would not catch a change to the result shape.
- **F182:** `getSiteConfig` reads `NEXT_PUBLIC_*`, which is inlined at build time. The env check reads runtime env. On a static production build the two can disagree, and CI only exercises `next dev`. The comment "čita se pri svakom pozivu" (read on every call) is misleading.
- **F183:** If cleanup throws after a test failure, the original failure is hidden. `auth_throttle_clear` does not report how many rows it deleted. The spec is not in REQUIRED_SPECS.

## Recommended follow-up features

**FU-A (major, CI, fixes the unfinished part of FU-4): a Playwright install retry that survives a hung apt.** Replace `nick-fields/retry` in the four install steps (verify and e2e, cache hit and cache miss) with a plain `run:` loop built on coreutils `timeout`, so a hang is really killed and retried. For example: `for i in 1 2; do sudo timeout -k 30s 9m npx playwright install-deps chromium webkit && break; echo "attempt $i failed"; sleep 15; done`, ending with a non-zero exit if both attempts fail. Alternatively, run apt with `-o Acquire::Retries=3 -o Acquire::http::Timeout=30` so it cannot hang on a mirror. Keep the step `timeout-minutes` above the sum of both attempts. In the `verify` job, install only Chromium deps (webkit is not needed for check-prerender-warnings). Done when a CI run log shows the per-attempt timeout firing and a second attempt starting. It can be forced once on a throwaway branch with a short timeout such as `timeout 1s`, then reverted. Alternatively the orchestrator can accept two consecutive green runs plus a code review of the loop.

**FU-B (minor, AS-015 signal hygiene).**
- In `submitContact`, do not send the "contact email not delivered" Sentry event when `reason === "skipped_test_data"`. Add a `submitContact` unit test where `notify` returns `skipped_test_data` and `captureMessage` must not be called.
- Report a timeout as its own reason (`timeout`) instead of a generic exception.
- In the timeout test, assert Sentry, assert the call is still pending at 4999 ms, and restore real timers in `finally`.
- Assert the env-check `captureMessage`, and mock it explicitly so the test does not depend on run order.
- Type the `notify` return as `ContactEmailResult` instead of `unknown` plus a cast.

**FU-C (minor, AS-018/019/017 normalisation edge cases).**
- Strip a `(0)` trunk prefix before taking the digits. Require 8–15 digits and reject letters.
- Reject reserved Instagram paths (p, reel, reels, explore, accounts, stories, tv) and handles with a leading or trailing dot.
- Run the production social env check on the normalised values (an empty `instagramUrl` or `whatsappUrl` counts as missing), so a set but invalid value is reported.
- Fix the misleading comments in site.ts.

**FU-D (minor, CI spec guard for the contact form).** Add `"AS-013-AS-014-contact-submit.spec.ts": { min: 2, projects: DESKTOP_ONLY }` to REQUIRED_SPECS and raise the responsive spec `min` from 4 to 11. In the contact e2e, rethrow the original failure before a cleanup error (or combine both messages). Optionally, add an e2e for a second consecutive validation error keeping values. FU-B, FU-C and FU-D are small and can be folded into F178 (M9).

## Test data
- The validator created no test data, and no real email was sent: the reviewers and the validator did not run e2e.
- `node scripts/report-stale-test-data.mjs 0` (read-only), before and after the vitest run, showed the same result: 24 venues and 11 users, all pre-existing leftovers dated 2026-12-13 to 2026-12-23 11:33 and tracked in F124, and 0 test contact messages. So the live fixtures from the vitest run cleaned up after themselves.
- One reviewer left a scratch node file outside the repo (C:/Users/Korisnik/AppData/Local/Temp/claude/s/540796740753/scratchpad/t.cjs).

---

## Raw output: `npm run lint`
```

> qr-order-easy@0.1.0 lint
> eslint .

EXIT 0
```

## Raw output: `npm run typecheck`
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```

## Raw output: `npm test` (vitest run --coverage, single run; 22 identical jsdom "Not implemented: Window's scrollTo() method" lines removed)
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  237 passed (237)
      Tests  1710 passed (1710)
   Start at  17:36:17
   Duration  1545.93s (tests 45%, environment 33%, import 11%, setup 10%, worker 1%)

Environment  jsdom was created 237 times · 460.39s total, 33% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   95.15 |    92.41 |   93.26 |   95.85 |                   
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
 ...p/admin/poruke |       0 |        0 |       0 |       0 |                   
  actions.ts       |       0 |        0 |       0 |       0 | 1-34              
  page.tsx         |       0 |        0 |       0 |       0 | 11-17             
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
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 32                
 ...mponents/admin |    99.4 |    91.44 |     100 |   99.36 |                   
  ...s-section.tsx |     100 |    81.81 |     100 |     100 | 41-42,73-77       
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 32                
  ...s-section.tsx |     100 |    93.33 |     100 |     100 | 38,50             
 ...mponents/guest |   97.85 |       90 |     100 |   98.01 |                   
  ...gory-grid.tsx |      96 |    82.35 |     100 |   95.71 | 116-118           
  my-orders.tsx    |     100 |    82.35 |     100 |     100 | ...-53,65,128-132 
  ...e-buttons.tsx |   98.14 |    95.65 |     100 |   98.88 | 43                
 ...nts/guest/cart |   94.39 |    91.93 |    92.1 |   94.38 |                   
  ...menu-cart.tsx |   94.39 |    91.93 |    92.1 |   94.38 | ...37,195,222-223 
 ...onents/landing |     100 |    86.66 |     100 |     100 |                   
  ...animation.tsx |     100 |     62.5 |     100 |     100 | 14-39             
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
 src/config        |     100 |    96.66 |     100 |     100 |                   
  site.ts          |     100 |    96.66 |     100 |     100 | 21                
 src/lib/admin     |     100 |    98.54 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   99.15 |    96.35 |     100 |   99.65 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  staff.ts         |     100 |    98.78 |     100 |     100 | 84                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/email     |     100 |    94.28 |     100 |     100 |                   
  contact.ts       |     100 |     91.3 |     100 |     100 | 31,44             
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |    98.4 |    94.52 |   98.61 |   98.98 |                   
  cart.ts          |     100 |    93.87 |     100 |     100 | 45,55,137         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order.ts         |   99.02 |    98.82 |     100 |    98.8 | 148               
  t.ts             |      50 |      100 |      50 |      50 | 20                
 src/lib/landing   |   98.52 |    95.38 |     100 |   98.21 |                   
  contact.ts       |   97.77 |    93.61 |     100 |   97.43 | 52                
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
  ...base.types.ts |       0 |      100 |     100 |       0 | 702               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
 src/lib/venue     |     100 |       98 |     100 |     100 |                   
  logo-client.ts   |     100 |    96.55 |     100 |     100 | 25                
  settings.ts      |     100 |    98.59 |     100 |     100 | 119               
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 95.15% ( 4633/4869 )
Branches     : 92.41% ( 3167/3427 )
Functions    : 93.26% ( 1107/1187 )
Lines        : 95.85% ( 3951/4122 )
================================================================================
EXIT 0
```
