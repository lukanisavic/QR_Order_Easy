# M6 — Scrutiny (Panel osoblja uživo)

Date: 2026-12-21 · HEAD 378cb4d · Reviewer: scrutiny validator (read-only)
Method: 17 parallel per-feature reviewers (F098+F164 reviewed together because F164 removes F098's code), plus my own independent check of the key claims. Full unit suite with coverage, lint and typecheck were run (output at the bottom). E2E specs were not run here; CI runs them, and `scripts/check-e2e-projects.mjs` fails CI if any required spec is missing or skipped.

## Verdict: FAIL (0 blocker, 3 major)

Every assertion's behaviour is present in the code. Three assertions are FAIL (major):
- AS-124 and AS-179: the behaviour works today, but no test would catch it if it broke. The wiring into the real UI or provider is untested.
- AS-136: a real failure path shows a busy table as "free", and no test covers it.

## Assertions

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-038 | PASS | – | Blocked at three server-side levels: `requireRole("panel")` in the layout, `PageGuard` on every page, and an owner check in every owner server action. `AS-037-page-guards.test.ts` checks every `page.tsx`, so a new unguarded page fails it. Minor: `test_AS_038_staff_nav_has_no_owner_page_links` only shows links are hidden. |
| AS-140 | PASS | minor | The e2e test at 375/768/1280 px checks tab height ≥44, no horizontal overflow and the active tab. The unit tests only check class names (mirror). Locally the e2e skips when there is no key; CI enforces it. Nothing checks that "Moj nalog" is reachable at 375 px. |
| AS-122 | PASS | minor | Realtime is filtered by venue; it reloads on SUBSCRIBED and also polls every 30 s. The e2e measures guest confirmation → staff card in <2 s with no navigation. Minor: the e2e uses a fixed 3 s sleep, not a "subscribed" signal. `conn` starts as "connected", and with no session the subscription runs without a token and the failure is silent. |
| AS-123 | PASS | – | The e2e checks table name, `2× Espresso`, item note, order note and `6,50 €` against real data. |
| AS-124 | FAIL | major | `time-ago.ts`/`time-ago.tsx` are correct and tested, but against a stand-in `List` component. `order-time-ago` appears in no unit or e2e test. Removing `<TimeAgo>` from `order-board.tsx:59` would break no test. Also: no correction for a wrong device clock; 60–119 min both show "prije sat vremena". |
| AS-125 | PASS | – | No sound on first load or reload (the e2e counts real `AudioBufferSourceNode.start` calls); it does sound on another staff tab. Minor: `activate()` catch is silent (`engine.ts:138-140`). |
| AS-126 | PASS | – | Mute is checked in one place (`engine.ts:62`) and covers order and request sounds. The e2e checks it survives a reload. |
| AS-127 | PASS | minor | Bad saved values are clamped, storage access is try/catch, and the e2e reload shows 40. Minor: volume 0 still shows as "on"; a failed save is silent; any key release (incl. Tab) plays the preview. |
| AS-128 | PASS | – | `onstatechange` brings the button back to "not active" when audio is suspended; unit-tested. |
| AS-129 | PASS | – | The trigger writes `accepted_by := auth.uid()` and ignores any value the client sends. A `FOR UPDATE` lock stops a double accept. The live test covers the race result and other venues. |
| AS-130 | PASS | – | The RPC, the trigger and a CHECK constraint all reject a blank reason (Unicode whitespace, zero-width characters) or one over 300 characters, including direct UPDATEs. |
| AS-131 | PASS | minor | The trigger and RPC allow forward steps only; rejected and served are final. Live tests cover skips, backward moves and served→*. Minor: the "second staff member" test uses the same user (`order-advance-live.test.ts:103-108`), so parallel advance is only shown by reading the code. |
| AS-132 | PASS | – | The two-browser e2e asserts each status within 2 s and that the served card is removed. The live test measures realtime delivery under 2 s. |
| AS-133 | PASS | minor | Table name, separate card and cash labels, amber marking; sound plays for new request ids. Minor: `ServiceRequestList` returns null when the orders load failed (`service-request-card.tsx:76`), hiding requests that did load. Card and cash differ only by text. |
| AS-134 | PASS | – | The guard trigger blocks reopening, takeover and forged columns. A conditional update gives `already_resolved`. The e2e checks it disappears on both panels. |
| AS-135 | PASS | minor | Tables are matched by table_id and labelled with text, not only colour. The table list itself refreshes only every 30 s or on visibility change, not live. |
| AS-136 | FAIL | major | False "free". If the server-side load of calls fails (`staff-shell.tsx:37-42` → `initialRequests=null`), the provider starts with `requests=[]`. `requestsReady` (`staff-orders-provider.tsx:75`) is not in the context value (`:311`). `TablesGrid` only looks at the orders `load.kind`, so a table with only an open call shows as **free** until a reload succeeds. No test covers it. No test covers accepted/preparing/ready one by one either. |
| AS-137 | PASS | minor | Filter is `served_at >= now-7d` with keyset pagination (30 per page plus "load more"). The e2e has 32 served orders plus excluded old-date, other-status and other-venue orders. Minor: no seed for a rejected order or a boundary case (6d23h / 7d1h). The query unit test mirrors the implementation. |
| AS-079 | PASS | – | The staff action updates only `is_unavailable`. `submit_order` rejects an unavailable product from a stale cart (`product_unavailable`). The e2e checks the guest view live. |
| AS-080 | PASS | – | Same path with an explicit `false`; live and e2e tests. |
| AS-081 | PASS | minor | The DB trigger `products_guard` blocks every other column; RLS lets only owners delete or insert. The live test covers each column, delete, insert and another venue. Minor: the guard is a block-list (a future column would be editable by staff), and it applies only to role `'staff'`. |
| AS-138 | PASS | minor | `/panel/porudzbine` has 4 screens behind the owner guard, and the server actions accept `staff|owner`. Minor: no live test of the owner changing product availability or resolving a request. |
| AS-139 | PASS | – | The DB copies the accepter's and server's names at the moment of change, and they cannot be forged. The live test covers two employees, a rename and another venue. |
| AS-174 | PASS | minor | Client (`Array.from`) and DB (`char_length`) both count code points; 200 accepted, 201 rejected, emoji, diacritics and whitespace covered in the live test. Minor: the RPC checks length before `btrim`; NUL or a lone surrogate gives a generic error. |
| AS-175 | PASS | – | Shown on the board and in history; e2e. |
| AS-177 | PASS | minor | Day is Europe/Podgorica; advisory lock plus a unique index. The live test fires 10 parallel submits and covers midnight and DST. Minor: the `max+1` number is reused after the owner deletes the latest order, and an authenticated insert can backdate `created_at`. |
| AS-178 | PASS | – | `#N` shows in guest confirmation, "my orders", the staff board (e2e) and history (unit `history-number` = `#12`). |
| AS-179 | FAIL | major | The wav files differ (different sha256) and the engine plays the service sound for request kinds. But every AS-179 test drives `createSoundEngine` directly. Changing `staff-orders-provider.tsx:143` to `play()` or `play("order")` would break no test. If `poziv-konobara.wav` fails to load, requests silently fall back to the order sound, so AS-179 is not met and nothing shows it. |
| AS-180 | N/A (retired) | – | Retired by user decision (FUNKCIONALNE-ODLUKE.md "Izmjena odluke 8"); replaced by AS-190. |
| AS-165 | PASS | minor | Measured in this run: lines 95.62%, statements 94.84%, branches 91.3%, functions 93.42%. 90% thresholds are enforced in `vitest.config.mts`; exclusions are small (about 2.5%). Minor: `live-fixtures.ts` retries non-idempotent RPCs on 5xx or timeout and fakes a 200 for a 422 on create-user. The `network` regex is broad. Cleanup swallows errors. Live tests skip silently without env vars. |
| AS-190 | PASS | – | The card shows only table, method label, time and the "Riješeno" button. The unit and e2e tests check for no `€` and no `\d+[.,]\d{2}` after a real served order. The drop migration is idempotent. Minor: the cash, waiter and no-table unit cases skip the digit regex; the e2e covers card only; live-DB application of the drop is not confirmed here. |

## Recommended follow-up features

**FU-1 (AS-124, major): test that the real order board shows the age.** Add a unit test that renders the real `OrderBoard` (and `ServiceRequestCard`) with a mocked `useStaffOrders` and fake timers. It must check that each card's `order-time-ago` shows the right text (e.g. "prije 3 minuta") and that it moves to "prije 4 minuta" when the clock advances, without remounting. Optionally fix the device-clock problem: on load, measure the gap between server time (a response `Date` header or `now()` from the RPC) and `Date.now()`, and subtract it. Also show finer age above 60 min (e.g. "1 h 45 min"). Done when removing `<TimeAgo>` from `order-board.tsx` makes the test fail.

**FU-2 (AS-136, major): no false "free" table when calls failed to load.** Expose the calls loading state from `StaffOrdersProvider` (`requestsReady`, or a requests `load.kind`). `TablesGrid` must show loading/error with a retry instead of tiles while calls are not loaded, the same way it already treats orders. Add unit tests:
- `initialRequests=null` plus an open call on a table: that table is never shown as "free".
- After a successful reload, the table shows as busy.
- A parameterised test over all six statuses (pending, accepted, preparing, ready busy; served, rejected free).

Related to AS-133: `ServiceRequestList` should show requests that loaded even if the orders load failed.

**FU-3 (AS-179, major): test the request sound from the realtime path.** Add a provider-level test. Mock `createBrowserSoundEngine`, push a realtime `service_requests` INSERT for each kind (`waiter`, `pay_card`, `pay_cash`), and assert `play` was called with that kind, never `"order"`. Also assert a new order calls `play("order")`. If `poziv-konobara.wav` fails to load, the engine should make a different built-in tone (e.g. a two-tone oscillator), not reuse the order sound. Add a unit test that the fallback buffer differs from the order buffer. Report the failed load to Sentry.

**FU-4 (minor, hardening):** a combined small-fixes feature:
- (a) Start `conn` as "disconnected" until the first SUBSCRIBED. Show the warning if there is no session. Add a `data-realtime` attribute and use it in the e2e instead of the 3 s sleep.
- (b) Treat volume 0 as muted, or show a warning. Play the preview only on arrow, Page and Home/End keys.
- (c) Send `activate()` failures to Sentry.
- (d) In `live-fixtures.ts`, retry only GET/HEAD and remove the fake-200 for create-user. Narrow the network regex. Fit attempts × timeout inside the test timeout. In CI, fail when live env vars are missing (`REQUIRE_LIVE=1`).
- (e) Add the `\d+[.,]\d{2}` check to the AS-190 cash, waiter and no-table unit cases, plus a cash e2e variant.
- (f) A truly parallel live test with two different staff sessions advancing the same order: exactly one `ok`.
- (g) Live tests of the owner calling `setProductUnavailableAction` and `resolveRequestAction`, including against another venue.
- (h) Make `products_guard` an allow-list (only `is_unavailable` may change for non-owners).
- (i) Move the note length check in `submit_order` after `btrim`, and strip NUL and lone surrogates in `noteSchema`.

**FU-5 (decision, no new code yet):** needs a new assertion ID if adopted.
- Should a deleted order's daily number be reused? If not, add a per-venue per-day counter table.
- Owners cannot rename staff because of `profiles_guard`, and deleting staff while logged in may conflict with `orders_status_flow`, which blocks changing `accepted_by`. Settle both before M7 F064 (removing staff).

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

### Unit tests + coverage (`npm test` = `vitest run --coverage`)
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

 Test Files  170 passed (170)
      Tests  1280 passed (1280)
   Start at  14:24:10
   Duration  774.02s (tests 42%, environment 36%, setup 10%, import 10%, worker 1%)

Environment  jsdom was created 170 times · 258.71s total, 36% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   94.84 |     91.3 |   93.42 |   95.62 |                   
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
 src/app/osoblje   |    61.9 |    63.63 |      45 |   64.91 |                   
  actions.ts       |   60.34 |    63.63 |   41.17 |   63.46 | 14-48             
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
 ...mponents/staff |   97.02 |    92.63 |   98.51 |   98.57 |                   
  history-list.tsx |   97.91 |    97.43 |     100 |     100 | 39                
  ...r-actions.tsx |   92.22 |    82.92 |   93.33 |   93.67 | 50,80-81,98,158   
  ...ucts-list.tsx |    98.5 |    97.72 |     100 |     100 | 71                
  ...uest-card.tsx |   97.05 |    93.75 |     100 |     100 | 24                
  ...-provider.tsx |   97.11 |    89.02 |   98.21 |   99.37 | 90                
  staff-tables.tsx |    87.5 |      100 |     100 |   85.71 | 17                
  tables-grid.tsx  |     100 |     87.5 |     100 |     100 | 27-36,65,103      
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
 src/lib/guest     |   98.38 |    94.41 |   98.57 |   98.96 |                   
  cart.ts          |     100 |    93.87 |     100 |     100 | 45,55,137         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order.ts         |   99.01 |    98.82 |     100 |   98.79 | 142               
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
 src/lib/sound     |   99.13 |     94.8 |     100 |     100 |                   
  engine.ts        |     100 |    94.33 |     100 |     100 | 86,140-143        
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
Statements   : 94.84% ( 3621/3818 )
Branches     : 91.3% ( 2342/2565 )
Functions    : 93.42% ( 895/958 )
Lines        : 95.62% ( 3083/3224 )
================================================================================
EXIT 0
```
