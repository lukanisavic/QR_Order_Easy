# M6 — Scrutiny, pass 2 (Panel osoblja uživo)

Date: 2026-12-21 · HEAD fab3a08 · Reviewer: scrutiny validator (read-only)

## Previous pass
Pass 1 (HEAD 378cb4d): **FAIL (0 blocker, 3 major)**.
- AS-124: the real board's age display was untested.
- AS-179: the provider never sent the request sound kind through a tested path.
- AS-136: a table could show as "free" when calls failed to load.

Follow-ups F165 (FU-1, FU-3), F166 (FU-2) and F167 (FU-4) were completed. FU-5 is a decision item and is still open.

## Method
- Four parallel reviewers looked only at code and assertions: F165, F166, F167 app code, and F167 test infrastructure.
- I checked the three pass-1 majors and the two new major claims myself.
- I ran the full unit suite with coverage, plus lint and typecheck. Output is at the bottom.
- Live-DB tests ran because `.env` has the live keys. The F167 live files passed, which also shows the `submit_order` btrim migration is applied.
- E2E specs were not run here. CI runs them, and `check-e2e-projects` fails CI on a missing or skipped spec.
- Features unchanged since pass 1 keep their pass-1 findings.

## Verdict: PASS (0 blocker, 0 major at assertion level)
All three pass-1 majors are fixed, and each fix has a test that would fail if the behaviour broke:
- AS-124: removing `<TimeAgo>` or its interval fails `AS-124-order-board-time-ago.test.tsx`.
- AS-179: changing the provider to `play()` or `play("order")` fails `AS-179-provider-request-sound.test.tsx`. The fallback when the wav fails to load is a separate two-tone buffer, it is asserted to differ from the order buffer, and the failure goes to Sentry.
- AS-136: tiles render only when calls are loaded. The real provider and grid are tested through loading, error, failed retry and successful retry, plus one test per status for all six statuses.

One **major finding falls outside the M6 assertion texts**: item notes are trimmed differently in the app and in the database (see FU-A). It should be fixed, but it does not fail an M6 assertion.

## Assertions

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-038 | PASS | – | Unchanged since pass 1. Blocked at three server-side levels, and a test checks that every `page.tsx` has a guard. |
| AS-140 | PASS | minor | Unchanged. The e2e checks 375/768/1280 px. The unit tests only check class names. |
| AS-122 | PASS | minor | Realtime starts "connecting" and becomes connected only on SUBSCRIBED. With no session it shows disconnected. E2E specs wait on `data-realtime="connected"`, not a fixed 3 s sleep. Minor: a re-subscribe or sign-out does not reset the state (`staff-orders-provider.tsx:246-330`, `hasSession` is captured once). "Connecting" maps to `conn="connected"` (`:88`). The 30 s poll shows "connection lost" after 2 failures, which limits the impact. A fixed 750 ms pause after SUBSCRIBED is still there. |
| AS-123 | PASS | – | Unchanged. |
| AS-124 | PASS | minor | The real `OrderBoard` is tested with fake timers on order and request cards. The text ticks from 3 to 4 min and the DOM nodes are the same (no remount). Minor: no correction for a wrong device clock. 60–119 min all show "prije sat vremena". The `visibilitychange` re-tick is untested. |
| AS-125 | PASS | – | Unchanged. `activate()` exceptions now go to Sentry (`engine.ts:132-135`). |
| AS-126 | PASS | – | Unchanged. |
| AS-127 | PASS | minor | Preview plays only on volume keys (arrows, Page, Home/End). Volume 0 shows a `role="alert"` warning, but the status still says "on" (`data-sound="on"`). |
| AS-128 | PASS | minor | Activate button and "not active" state are unit-tested. A false return from `activate()` without an exception (e.g. no AudioContext) is not reported to Sentry. |
| AS-129 | PASS | – | New live test: two separate staff sessions advance the same order together with `Promise.all`, over 6 rounds. Exactly one succeeds, the other gets `invalid_transition`, and the DB records the winner's `accepted_by`/`_name`. The RPC POST is not retried. |
| AS-130 | PASS | – | Unchanged. |
| AS-131 | PASS | – | The pass-1 note (same-user "parallel" test) is fixed by the AS-129 F167 live test. |
| AS-132 | PASS | – | Unchanged. The e2e now waits on `data-realtime`. |
| AS-133 | PASS | minor | `ServiceRequestList` no longer hides calls when the orders load fails. Tested with the real provider and `initialOrders=null`. Minor: the call sound needs `load.kind==="ready"` (`staff-orders-provider.tsx:148`), and the tracker is primed on its first observation. Calls that arrive while orders are in error are listed but **never sound**, not even after orders load. The orders tab does not show the `requestsFailed` state. The test renders `ServiceRequestList` alone, not inside `OrderBoard`, and does not check the table name text. |
| AS-134 | PASS | – | Unchanged. |
| AS-135 | PASS | minor | Unchanged. The table list itself refreshes every 30 s or on visibility change, not live. |
| AS-136 | PASS | minor | Fixed. `requestsReady`/`requestsFailed` are exposed. The grid shows a skeleton or error with retry, never tiles, until calls load. `it.each` over the six statuses renders the real grid. Minor: `waitFor(... toHaveBeenCalled())` at test line 342 is always true, though the next wait still synchronises. If `initialRequests` were ever `undefined`, calls would be ignored, but today's only caller passes an array or null. |
| AS-137 | PASS | minor | Unchanged. No boundary seed at 6d23h/7d1h. |
| AS-079 | PASS | – | Unchanged. |
| AS-080 | PASS | – | Unchanged. |
| AS-081 | PASS | minor | `products_guard` is now an allow-list: `to_jsonb(new) - 'is_unavailable'` compared with old, so future columns are locked too. It applies to every authenticated non-owner, non-superadmin user, including users with no profile. There is no `updated_at` trigger to conflict with it. Minor: the live test does not try `id`/`venue_id` changes or a user with no profile. |
| AS-138 | PASS | – | New live test calls the real `setProductUnavailableAction`/`resolveRequestAction` with owner sessions. Own venue works. The other venue is refused both ways and the row is unchanged. A repeated resolve does not count as success. |
| AS-139 | PASS | – | `served_by`/`_name` and `accepted_by`/`_name` are checked live. |
| AS-174 | PASS | minor | General note: JS trims before the RPC (`src/app/m/[token]/actions.ts:29`), and the DB checks length after `btrim` (`20261227110000_...sql:30`). `stripUnstorable` removes NUL and lone surrogates. The migration matches the previous `submit_order` except for the two `btrim` checks; grants are kept by `create or replace`. For the item-note mismatch, see FU-A. |
| AS-175 | PASS | – | Unchanged. |
| AS-177 | PASS | minor | Unchanged. A deleted order's number is reused, and `created_at` can be backdated (FU-5). |
| AS-178 | PASS | – | Unchanged. |
| AS-179 | PASS | minor | Fixed (see verdict). Minor: when several calls arrive in one batch, only the first new kind plays. With no `createBuffer`, every `activate()` downloads the wav again and sends another Sentry report; this only happens outside a browser. The `hasServiceSound` doc comment is now inaccurate. |
| AS-180 | N/A (retired) | – | Retired by user decision (FUNKCIONALNE-ODLUKE.md "Izmjena odluke 8"; validation-contract.md appendix). Replaced by AS-190. |
| AS-165 | PASS | minor | Measured this run: lines 95.63%, statements 94.86%, branches 91.43%, functions 93.36%. 90% thresholds are enforced, and exclusions are unchanged. `REQUIRE_LIVE=1` and `CI_REAL_DB=1` are set for the whole CI workflow, and `tests/setup.ts` throws when the keys are missing, so live tests cannot skip silently in CI. The fetch layer retries only GET/HEAD and sign-in/create-user. Minor: `retryNet` (`tests/helpers/retry.ts:14-28`) still re-runs non-idempotent inserts on "fetch failed". This includes the 3 new F167 live files (venue inserts) and 3 older files, and can cause duplicate rows or flaky unique errors. `recoveredUsers()` is never used in teardown. Cleanup errors are still swallowed (`live-global-setup.ts:45`, `afterAll` blocks). |
| AS-190 | PASS | minor | The digit regex now also covers cash, waiter and no-table. The e2e runs for both card and cash, and `check-e2e-projects` requires 2 tests. Minor: `/\d+[.,]\d{2}/` misses whole-number amounts such as "350". |

## Recommended follow-up features

**FU-A (major, outside the M6 assertions): item notes trimmed the same way in the app and the DB.**
- The problem: `noteSchema` measures length after JS `.trim()`, which strips tabs, newlines and NBSP. The action sends item notes untrimmed (`src/app/m/[token]/actions.ts:28`). Postgres `btrim(x)` strips only spaces.
- The effect: an item note of 200 characters with a newline or tab at either end passes the client check. The DB then rejects it as `note_too_long`, and the guest sees a generic "unknown" error. Edge newlines are also stored.
- The unit test `test_AS_174_length_is_measured_after_trim_for_general_and_item_notes` asserts the client behaviour, which the DB contradicts.
- Fix: trim item notes in the action (`i.note.trim()`, omitted if empty), and/or use `btrim(x, E' \t\r\n\u00a0')` in `submit_order`.
- Tests: a live test that submits an item note of `"\n" + 200×a` and expects success with a 200-character stored note.

**FU-B (minor, AS-133): call sound while orders are in error.**
- Play the call sound when calls are loaded, whatever the orders `load.kind`. At least, do not prime the request tracker while orders are in error, so calls that arrived meanwhile still sound once.
- Show the `requestsFailed` state on the orders tab (`OrderBoard`/`ServiceRequestList`).
- Tests: a provider test with `initialOrders=null` where a realtime call INSERT plays its kind. Render the list inside `OrderBoard` and check the table name.

**FU-C (minor, AS-122): realtime state on re-subscribe or sign-out.**
- Reset to "connecting" when the subscribe effect re-runs.
- Handle `SIGNED_OUT` and an expired session in `onAuthStateChange` (set "disconnected").
- Map "connecting" that lasts longer than N seconds to the "connection lost" warning.
- Add unit tests for re-subscribe and sign-out.

**FU-D (minor, AS-165): test infra hygiene.**
- Make `retryNet` refuse to re-run writes, or stop wrapping inserts in it.
- Use `recoveredUsers()` in teardown, or delete it.
- Log or fail on cleanup errors instead of a blanket `catch {}`.
- Make the AS-136 `waitFor` at line 342 use `toHaveBeenCalledTimes`.

**FU-E (minor, AS-127/128/190):**
- Show volume 0 as a distinct status (e.g. `data-sound="silent"`), not "on".
- Report a `false` return from `activate()` to Sentry.
- Extend the AS-190 "no amount" check to whole-number amounts next to a currency word or symbol.

**FU-5 (decision, carried over from pass 1):**
- Should a deleted order's daily number be reused?
- Owners cannot rename staff because of `profiles_guard`, and deleting staff may conflict with `orders_status_flow`. Settle both before M7 F064.

## Command output

### Lint (`npm run lint`)
```

> qr-order-easy@0.1.0 lint
> eslint .

EXIT 0
```

### Typecheck (`npm run typecheck`)
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```

### Unit tests + coverage (`npm test` = `vitest run --coverage`; repeated jsdom "Not implemented: Window's scrollTo()" lines and ANSI colours removed)
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  178 passed (178)
      Tests  1319 passed (1319)
   Start at  15:57:26
   Duration  502.54s (tests 60%, environment 24%, setup 8%, import 7%, worker 1%)

    Isolate  178 workers spawned · ~768ms startup each (spawn + environment, per file)
             at least ~135.87s faster with isolate: false — reuses workers across files instead of one per file

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   94.86 |    91.43 |   93.36 |   95.63 |                   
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
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 ...mponents/admin |   98.96 |     84.7 |     100 |    98.9 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  venue-card.tsx   |     100 |    92.85 |     100 |     100 | 42                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 30                
  ...s-section.tsx |     100 |       80 |     100 |     100 | 37,49-66,94       
 ...mponents/guest |   97.85 |       90 |     100 |   98.01 |                   
  ...gory-grid.tsx |      96 |    82.35 |     100 |   95.71 | 116-118           
  my-orders.tsx    |     100 |    82.35 |     100 |     100 | ...-53,65,128-132 
  ...e-buttons.tsx |   98.14 |    95.65 |     100 |   98.88 | 43                
 ...nts/guest/cart |   94.39 |    91.93 |    92.1 |   94.38 |                   
  ...menu-cart.tsx |   94.39 |    91.93 |    92.1 |   94.38 | ...37,195,222-223 
 ...mponents/panel |   94.02 |    88.64 |    94.3 |   96.17 |                   
  ...s-manager.tsx |   91.15 |    84.15 |   94.28 |   94.85 | ...59,186,248,281 
  ...ies-panel.tsx |   88.88 |      100 |   83.33 |   88.88 | 31                
  ...s-section.tsx |     100 |       90 |     100 |     100 | 29                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   86.84 |    66.66 |     100 |   88.57 | 14-18             
  ...f-section.tsx |     100 |     87.5 |     100 |     100 | 15                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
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
 src/lib/admin     |     100 |    98.14 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   98.78 |    95.31 |     100 |    99.5 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/guest     |   98.38 |    94.41 |   98.59 |   98.97 |                   
  cart.ts          |     100 |    93.87 |     100 |     100 | 45,55,137         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order.ts         |   99.02 |    98.82 |     100 |    98.8 | 148               
  t.ts             |      50 |      100 |      50 |      50 | 20                
 src/lib/menu      |   99.05 |    98.05 |     100 |     100 |                   
  ...gory-image.ts |   98.07 |    98.41 |     100 |     100 | 15                
  gallery.ts       |   92.85 |    85.71 |     100 |     100 | 32                
  ...e-compress.ts |     100 |    95.23 |     100 |     100 | 57                
  products.ts      |   98.86 |    96.66 |     100 |     100 | 61,96             
 src/lib/panel     |     100 |    83.33 |     100 |     100 |                   
  nav.ts           |     100 |    83.33 |     100 |     100 | 24                
 src/lib/qr        |    90.9 |    82.92 |     100 |   94.25 |                   
  pdf.ts           |   88.75 |    79.31 |     100 |   92.85 | 97-101            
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
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 577               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 94.86% ( 3655/3853 )
Branches     : 91.43% ( 2381/2604 )
Functions    : 93.36% ( 900/964 )
Lines        : 95.63% ( 3112/3254 )
================================================================================
EXIT 0
```
