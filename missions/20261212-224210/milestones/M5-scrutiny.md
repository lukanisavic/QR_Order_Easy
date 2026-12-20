# M5 Scrutiny — Meni za gosta i slanje porudžbina — pass 2

Mission: 20261212-224210. Date: 2026-12-20. Reviewer: scrutiny-validator (code read-only).
Code under review: 4be87b7 (bef5bce changes only mission files). Pass 1 is kept below.

**Overall verdict: PASS, no blockers. 40 PASS, 1 INCONCLUSIVE (AS-079, staff half is F061 in M6).**
The five pass-1 blockers (AS-100, 106, 110, 120, 130) are fixed and tested. Six majors remain; fix FU-10 and FU-11 before M5 closes.

How it was reviewed: 9 parallel reviewers covered the 11 follow-up features (F147+F158 and F151+F157 were paired) and got
only assertion text and file lists. The 16 original features were not given new reviewers: rows marked (p1) keep the pass-1
code review, backed only by today's full test run. REPRODUCED means shown by a throwaway component test outside the repo, with a passing
control. Everything else is from reading code. Reviewers also ran read-only queries on the live database.

## Assertion results

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-047 | PASS (p1) | - | Disabled page e2e; RPC refuses submit |
| AS-060 | PASS (p1) | minor | RLS holds; some checks would also pass on a network error (F155) |
| AS-061 | PASS (p1) | - | Live test: row unchanged |
| AS-066 | PASS | - | Real owner UI reorder, then guest page (e2e) |
| AS-076 | PASS (p1) | minor | formatPrice everywhere; format untested in "Moje porudžbine" |
| AS-077 | PASS (p1) | - | Snapshot price, live test |
| AS-078 | PASS (p1) | - | Snapshot survives delete, live test |
| AS-079 | INCONCLUSIVE | - | Guest half passes. Staff UI does not exist yet (F061, M6) |
| AS-087 | PASS | major | Works, but no test covers the error wiring in fetch.ts / page.tsx: the old "not found during an outage" bug could return unnoticed |
| AS-092 | PASS | - | Owner UI, guest page and RPC refusal all tested |
| AS-094 | PASS | major | Same untested wiring as AS-087 |
| AS-097 | PASS (p1) | - | anon e2e |
| AS-098 | PASS (p1) | minor | No broken-logo fallback (F155) |
| AS-099 | PASS | minor | e2e checks a gallery image really loads; uploaded images not checked. No image set gives a grey strip |
| AS-100 | PASS | major | Click shows only that category, unit + e2e. Keyboard focus is lost on open and back |
| AS-101 | PASS | - | All-hidden and empty categories absent (e2e) |
| AS-102 | PASS (p1) | minor | No feedback when "Dodaj" is tapped at 20 |
| AS-103 | PASS (p1) | - | Unit + e2e |
| AS-104 | PASS (p1) | - | Unit + e2e |
| AS-105 | PASS (p1) | minor | UI counts emoji as 2 |
| AS-106 | PASS | major | Current prices shown. REPRODUCED: two tabs with different menu versions rewrite the cart endlessly, so price and total flicker |
| AS-107 | PASS | major | Items, quantities and item notes survive. The general order note is lost on reload, which causes the AS-110 duplicate |
| AS-108 | PASS | minor | Empty cart refused at every layer. The "no partial order" live test only asserts more than 0 items |
| AS-109 | PASS | minor | Closing the cart while sending can hide the confirmation |
| AS-110 | PASS | major | Normal second order works. REPRODUCED: after a lost response the key logic can duplicate or swallow an order (FU-10) |
| AS-111 | PASS (p1) | minor | No "not updated" hint when polling fails |
| AS-112 | PASS (p1) | minor | Status and reason shown |
| AS-113 | PASS | minor | Filtered by device and venue. Blocked storage plus reload loses own history |
| AS-114 | PASS | minor | Row stored. No staff screen reads it yet (AS-133, M6), so "Konobar je pozvan" is not yet true in practice |
| AS-115 | PASS | major | Row stored, but see AS-173 |
| AS-116 | PASS | minor | Visible text is from sr.json. The English check covers 11 of 63 strings; html lang can be "en" |
| AS-117 | PASS | minor | No switcher; a flag-only button would escape the test |
| AS-118 | PASS | minor | No payment code; tests inspect only cart and menu |
| AS-120 | PASS | minor | Unavailable, hidden and deleted products are named. Old error text stays after the item is removed |
| AS-121 | PASS | minor | DB price stored. No test covers actions.ts passing expected prices and key to the RPC |
| AS-130 | PASS | minor | Tabs, newlines, NBSP and zero-width refused. Other invisible characters (U+200E, U+00AD, U+2800, U+3164) still accepted |
| AS-131 | PASS | minor | Trigger enforces order; some skips (accepted to served) have no live test |
| AS-171 | PASS (p1) | minor | 3h59 / 4h01 live tests |
| AS-172 | PASS | minor | Server lock + countdown. If the phone clock moves back, the button stays locked too long |
| AS-173 | PASS | major | Shared limit holds. REPRODUCED: the wrong method can show "Poslato ✓". No UI test shows pay buttons unlocking |
| AS-176 | PASS | - | Capped in cart, zod, RPC and table, including split rows |

Carried over from earlier milestones, all now closed on the guest side:

| ID | Result | Reason |
|---|---|---|
| AS-048 | PASS | Superadmin UI off/on, same token reopened (e2e) |
| AS-072 | PASS | New price on the menu and in the cart |
| AS-074 | PASS | Hidden through the owner UI, absent for the guest (e2e) |
| AS-075 | PASS | Unhidden through the owner UI, visible again (e2e) |
| AS-093 | PASS | Reactivated through the owner UI, same token works (e2e) |

Partly reviewed, belongs to M6: AS-139. Staff can set their own display_name to empty or to a colleague's name before accepting
(inferred, not executed), and no test asserts served_by_name.

## Recommended follow-ups

**FU-10 (major; AS-106, AS-107, AS-110): order retry and tab sync.** (a) The general order note is only in React state but is part
of the idempotency fingerprint (guest-menu-cart.tsx:49,122). Reproduced: note, send, response lost, reload, send gives a new key,
so a second order is stored. Persist the note with the cart. (b) The key is not cleared when the cart is emptied. Reproduced: send,
response lost, remove the item, add it again within 10 minutes: same key, so the RPC returns the old order and the guest sees
"sent" although nothing new was stored. After a network error, check get_device_orders and tell the guest if the order did arrive;
clear the key when the cart becomes empty. (c) Tabs: apply menu names and prices at display time only, or do not save a refresh that
was triggered by a storage event. (d) Clear the old error when the cart changes, and use the in-memory key when storage is
readable but not writable. Tests for each sequence.

**FU-11 (major; AS-115, AS-173): payment label.** service-buttons.tsx:119-123 never clears payKind on cooldown. Reproduced: card
succeeds, a minute later cash is sent and the response is lost, retry returns cooldown, and "Karticom" shows "Poslato ✓". Clear
payKind and its stored key on cooldown, or have the RPC return the stored kind. Remove the confirmation when the countdown ends (it
now stays at "0:00") and cap the stored end time at 60 s. Tests: this sequence, and both pay buttons unlocking after a minute.

**FU-12 (major; tests for AS-087, AS-094, AS-121, AS-108, AS-173, AS-172): tests that miss real regressions.** Test fetchGuestMenu and
the page with an RPC error; submitOrderAction passing the key and expected prices; a partial-order test requiring all items; a
parallel card + cash live test; in the cooldown e2e, wait for the server's answer before counting rows.

**FU-13 (major; CI proof): check-e2e-projects.mjs.** It accepts 20 passed pixel-7 tests and 1 guest test on desktop. There are 26, so
all 6 F154 tests could vanish and it would still pass (a reviewer confirmed this with a synthetic report). Require the spec files by
name on both projects. Upload playwright-results.json on failure.

**FU-14 (major; AS-100): keyboard focus.** Move focus to the category heading on open and back to the card on return. Handle reload
and browser Forward inside a category.

**FU-15 (minor, can join F155 or M6):** require a visible character in reject reasons; validate display_name and assert
served_by_name (AS-139, before F-features that show names); English check against all en.json strings; Serbian label for the toast
region; html lang.

## CI (GitHub API)

Run 50601332879 (4be87b7, reviewed code): verify success, e2e success, guest proof step success.
Playwright was not run locally; all e2e evidence is from CI. CI runs it against `npm run dev`, not the production build.

## Full output

`npm test`: 134 files, 907 tests passed, 0 failed. Lines 95.38%, branches 90.68%, functions 93.62%, statements 94.59%.

### npm run lint
```

> qr-order-easy@0.1.0 lint
> eslint .

exit 0
```

### npm run typecheck
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

exit 0
```

### npm test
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

 Test Files  134 passed (134)
      Tests  907 passed (907)
   Start at  09:31:09
   Duration  521.72s (tests 59%, environment 26%, setup 8%, import 6%, worker 1%)

Environment  jsdom was created 134 times · 127.85s total, 26% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   94.59 |    90.68 |   93.62 |   95.38 |                   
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
 src/app/osoblje   |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 src/app/panel     |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...nel/kategorije |    89.1 |     75.8 |   93.93 |   88.76 |                   
  actions.ts       |   83.87 |       65 |   90.47 |   82.69 | 32-40,95-99       
  image-action.ts  |   97.36 |    95.45 |     100 |   97.22 | 77                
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
 ...mponents/guest |   98.15 |    90.35 |     100 |   98.55 |                   
  ...gory-grid.tsx |   96.66 |    85.71 |     100 |   96.42 | 58                
  my-orders.tsx    |     100 |    82.35 |     100 |     100 | ...-53,65,128-132 
  ...e-buttons.tsx |   97.59 |    94.33 |     100 |   98.52 | 42                
 ...nts/guest/cart |   92.63 |    83.63 |   89.47 |    92.3 |                   
  ...menu-cart.tsx |   92.63 |    83.63 |   89.47 |    92.3 | ...75,202-203,349 
 ...mponents/panel |   94.02 |    88.64 |    94.3 |   96.17 |                   
  ...s-manager.tsx |   91.15 |    84.15 |   94.28 |   94.85 | ...59,186,248,281 
  ...ies-panel.tsx |   88.88 |      100 |   83.33 |   88.88 | 31                
  ...s-section.tsx |     100 |       90 |     100 |     100 | 29                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   86.84 |    66.66 |     100 |   88.57 | 14-18             
  ...f-section.tsx |     100 |     87.5 |     100 |     100 | 15                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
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
 src/lib/guest     |   98.33 |     94.3 |    98.5 |   98.93 |                   
  cart.ts          |     100 |    93.33 |     100 |     100 | 45,55,117         
  device.ts        |      92 |    78.78 |     100 |     100 | 39-43,50-53       
  order.ts         |   99.03 |    98.82 |     100 |    98.8 | 142               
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
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 577               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 94.59% ( 2520/2664 )
Branches     : 90.68% ( 1664/1835 )
Functions    : 93.62% ( 632/675 )
Lines        : 95.38% ( 2148/2252 )
================================================================================
exit 0
```

---

# M5 Scrutiny — Meni za gosta i slanje porudžbina — pass 1

Mission: 20261212-224210. Date: 2026-12-19. Reviewer: scrutiny-validator (code read-only).
Code under review: c16d301 (code tree identical to 5f48baf). 16 parallel per-feature reviewers got only
assertion text and file lists. Defects marked REPRODUCED were confirmed by a throwaway component test kept
outside the repo (its control case passed). Everything else is from code reading.

**Overall verdict: FAIL.** 5 assertions fail: AS-100, AS-106, AS-110, AS-120, AS-130.
No cross-guest data leak was found, and server-side prices and status order hold.

## Assertion results

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-047 | PASS | - | Disabled-venue page (guest-route e2e) and submit refused by the RPC (AS-120 live test) |
| AS-060 | PASS | minor | anon has no table privileges and RLS is authenticated-only. Some checks use `data ?? []`, so they also pass on a network error |
| AS-061 | PASS | - | anon cannot UPDATE or execute set_order_status; live test checks the row is unchanged |
| AS-066 | PASS | minor | Owner and guest use the same sort. No single test goes from a real owner reorder to the guest page |
| AS-076 | PASS | minor | All displayed prices use formatPrice. Format untested in "Moje porudžbine" |
| AS-077 | PASS | - | Snapshot price; live test changes the price afterwards |
| AS-078 | PASS | - | Snapshot survives product delete; live test |
| AS-079 | INCONCLUSIVE | - | Guest half and staff RLS permission pass. Staff UI to mark a product does not exist yet (F061, M6) |
| AS-087 | PASS | major | Works, but any RPC error shows a valid QR as "nije pronađen" (fetch.ts:18-21) |
| AS-092 | PASS | - | Inactive page and submit refusal both tested (guest-route e2e, AS-120 live) |
| AS-094 | PASS | major | Correct for an unknown token; same false "not found" during an outage |
| AS-097 | PASS | - | anon e2e, no login |
| AS-098 | PASS | minor | Logo and colour bar render. No broken-logo fallback; colour is only a 4px bar |
| AS-099 | PASS | major | Component tested, but no test checks an image on the real guest route: losing image_url in the RPC would go unnoticed. No image set gives a grey bar |
| AS-100 | **FAIL** | blocker | REPRODUCED. Categories have no click, link or button; all products are always listed inline (category-grid.tsx:41-69). No test clicks a category |
| AS-101 | PASS | minor | Hidden in both RPC and UI. No guest e2e with a category whose only products are hidden |
| AS-102 | PASS | minor | Counter updates. At 20, "Dodaj" does nothing and gives no feedback |
| AS-103 | PASS | - | Unit + e2e |
| AS-104 | PASS | - | Unit + e2e |
| AS-105 | PASS | minor | 200 limit on client, server and DB. UI counts emoji as 2 |
| AS-106 | **FAIL** | blocker | REPRODUCED. Cart total uses the price stored when the item was added, even after a reload; the server charges the current price. Example: cart 1,50 €, menu 9,00 €. No test |
| AS-107 | PASS | major | Survives reload. Two tabs overwrite each other's cart |
| AS-108 | PASS | major | Empty cart refused. But a product deleted between RPC validation and insert can leave an order with no items (see FU-4) |
| AS-109 | PASS | major | Confirmation shown and cart cleared. Items added while sending are wiped too (setItems([])) |
| AS-110 | **FAIL** | blocker | REPRODUCED. Send, tap "Zatvori", add a product, open cart: the old "Porudžbina je poslata" shows instead of the new cart, with no submit button. Guest can believe order 2 was sent. Tests only close with `order-done` |
| AS-111 | PASS | minor | 3 s polling. A stuck request freezes updates with no hint |
| AS-112 | PASS | minor | Status and reason shown. e2e uses accepted -> rejected via the service key, a path the app forbids |
| AS-113 | PASS | minor | Filtered by device, venue, 4h. With storage blocked, history is always empty |
| AS-114 | PASS | major | Live test fails with clock skew (FU-9). Row stored and readable by venue staff. Old confirmation can show beside a new error |
| AS-115 | PASS | major | Card and cash stored as distinct kinds, but see AS-173 |
| AS-116 | PASS | major | Visible text comes from sr.json. With the English cookie the e2e checks only "Sto:", so hardcoded English in cart or orders would pass. html lang can be "en" |
| AS-117 | PASS | major | No switcher in guest code. Test only matches certain buttons; a select or link would pass |
| AS-118 | PASS | minor | No payment code. Tests cover only the cart component, not the full page |
| AS-120 | **FAIL** | blocker | Unavailable and hidden products are named, a deleted one is not (RPC returns product_name null). Guest is told to refresh, which does not help because the cart is never reconciled. No test asserts the name |
| AS-121 | PASS | - | Live test sends a forged price; DB price is stored |
| AS-130 | **FAIL** | blocker | `btrim(x)` strips only spaces, so a reason of only tabs or newlines is accepted by RPC and trigger (20261217140000:47,56,85,100). Not executed against the DB. Tests cover only empty and spaces |
| AS-131 | PASS | minor | Trigger enforces order on direct UPDATE too; live test |
| AS-171 | PASS | minor | 3h59 / 4h01 live tests. Old list stays on screen if polling keeps failing |
| AS-172 | PASS | major | Live tests fail on a machine whose clock is 2 s fast (FU-9). Server 60 s limit + countdown. Bypassed after refresh if storage is blocked |
| AS-173 | PASS | major | Shared limit works, but REPRODUCED: a rejected cash request shows "Zahtjev za plaćanje je poslat ✓". Staff see only card. No card+cash concurrency test |
| AS-176 | PASS | minor | Cap per line at every layer. Repeated lines in a direct RPC call allow 50 x 20. Disabled "+" untested |

Carried over from earlier milestones:

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-048 | INCONCLUSIVE | major | Code supports it; no test opens /m/<token> after a venue is re-enabled |
| AS-072 | PASS | - | Menu shows the new price on reload (guest e2e). The cart half is the AS-106 failure |
| AS-074 | PASS | - | Hidden product absent on the guest route (e2e) |
| AS-075 | INCONCLUSIVE | major | "Shown again" test uses a service-key query, not the guest page |
| AS-093 | INCONCLUSIVE | major | Test checks the DB flag and token; never reopens /m/<token> |

Totals for the 41 rows in the first table: 35 PASS, 5 FAIL, 1 INCONCLUSIVE. Carried over: 2 PASS, 3 INCONCLUSIVE.

## Recommended follow-ups

**FU-1 (blocker; AS-106, AS-110, AS-120, AS-109, AS-107): cart state fixes.** Clear the confirmation when the
cart is closed by any button or an item is added. On load and whenever `products` changes, refresh each cart
line's name, price and availability from the current menu; mark missing or unavailable products and let the
guest remove them. If the server price differs from the one shown at submit, tell the guest before the order is
stored. For a deleted product, have the RPC return product_id and name the item from the cart. On success remove
only what was sent. Sync tabs with the `storage` event. Clamp stored quantities over 20 instead of dropping them.
Tests: close with `cart-close` then order again; price change plus reload; product deleted while in the cart;
item added while sending.

**FU-2 (blocker; AS-100): category click.** Make each category card a keyboard-accessible control that shows its
products, and add unit and mobile e2e tests that click one category and see only its products. The contract is
immutable, so keeping the always-open list would need a new user-approved assertion.

**FU-3 (blocker; AS-130): whitespace-only reasons.** New migration: reject a reason with no non-whitespace
character and trim all whitespace, in both the trigger and set_order_status, covering tab, newline and NBSP. Live
tests for each through the RPC and direct UPDATE. Also block client-set accepted_by_name/served_by_name on INSERT.

**FU-4 (major; AS-108, AS-120, AS-176): submit_order robustness.** Lock the product rows during validation, or
compare the inserted row count and raise. Add an idempotency key so a retry after a lost response does not create
a second order. Add a server-side rate limit per table/device, since the RPC is open to anon. Reject or sum
repeated product ids. Tests for each.

**FU-5 (major; AS-115, AS-173, AS-114, AS-172): honest request messages.** On cooldown say a payment request was
already sent and when to retry; do not label the unsent method "Poslato". Clear the old confirmation on each send.
Keep one in-memory device token when storage is blocked (also fixes AS-113). Tests: pay_cash returning cooldown;
parallel card + cash. Fix the race in the cooldown e2e, where the pay buttons disappear on rejection.

**FU-6 (major; AS-087, AS-094): separate load error.** Add an error state to GuestMenuState using the existing
loadError text and a retry, with a test that mocks an RPC error. Wrap fetchGuestMenu in React cache().

**FU-7 (major; tests for AS-048, AS-075, AS-093, AS-099, AS-101, AS-116, AS-117, AS-066): real guest-route e2e.**
Reopen /m/<token> after venue re-enable, QR reactivation, product unhide and a real owner reorder. Check a
category image loads and an all-hidden category is absent. With the English cookie, check cart, orders and error
pages. Assert no language control of any element type. Run the guest specs on pixel-7 in CI, which today runs them
only at desktop size.

**FU-9 (major; tests for AS-114, AS-115, AS-172, AS-173): clock-dependent live tests.** They backdate rows with the
test machine's Date.now() and only a 1 s margin against the database's now(). Derive the backdated time from the
row's own created_at or from database time, and make each test independent of earlier ones. Until then `npm test`
is red on this machine.

**FU-8 (minor):** broken image/logo fallback; html lang and 404 page in Serbian; stale-status hint when polling
fails; keep orders of deleted tables in get_device_orders; same product tie-break for owner and guest; stricter
AS-060 checks. Flaky AS-070 toast test: failed CI run 50170126488, then passed in later runs (candidate for F124).

## CI (GitHub API)

- 50172421823 (c16d301, reviewed commit): verify success, e2e success
- 50171418800 (5f48baf): verify success, e2e success
- 50170126488 (4d42fed): verify FAILED on `test_AS_070_failure_forbidden_and_network_errors_show_toast_and_keep_dialog`

Playwright was not run locally; e2e evidence is CI only (desktop-chromium; desktop-safari and iphone match only AS-067).

## Local test run

`npm test` exited 1: 5 failed, 841 passed, 0 skipped. All five are live cooldown tests that pass in CI on the
reviewed commit. Measured clock offset: this machine is about 1.5 to 2.8 s ahead of Supabase, GitHub and Google
(+/- 0.5 s). Four failures match that directly (61 s still blocked; retry_after 3 instead of at most 2); the fifth
(expected 3 rows, got 2) follows from the earlier failure in the same file. Coverage was not printed because the
run failed, so the 90% threshold is confirmed only by CI.

## Full output

### npm run lint
```

> qr-order-easy@0.1.0 lint
> eslint .

exit 0
```

### npm run typecheck
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

exit 0
```

### npm test
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8

 ❯ tests/unit/AS-172-AS-173-service-cooldown-live.test.ts (7 tests | 3 failed) 4457ms
   ❯ F093 create_service_request cooldown (živa baza) (7)
     × test_AS_172_waiter_repeat_within_a_minute_is_rejected_then_allowed_after_a_minute 744ms
     × test_AS_172_boundary_59_seconds_old_still_blocked 725ms
     × test_AS_173_payment_request_repeat_blocked_within_a_minute_allowed_after 1113ms
 ❯ tests/unit/AS-114-AS-115-service-requests-live.test.ts (4 tests | 2 failed) 4129ms
   ❯ F049 create_service_request (živa baza, anon) (4)
     × test_AS_115_pay_card_and_pay_cash_are_stored 710ms
     × test_AS_114_side_effect_other_venue_untouched_and_anon_has_no_direct_access 485ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 5 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/AS-114-AS-115-service-requests-live.test.ts > F049 create_service_request (živa baza, anon) > test_AS_115_pay_card_and_pay_cash_are_stored
AssertionError: expected { ok: false, error: 'cooldown', …(1) } to match object { ok: true }
(2 matching properties omitted from actual)

- Expected
+ Received

  {
-   "ok": true,
+   "ok": false,
  }

 ❯ tests/unit/AS-114-AS-115-service-requests-live.test.ts:60:48
     58|     // F146: kartica i keš dijele limit od 60 s — starimo zahtjev prij…
     59|     await admin.from("service_requests").update({ created_at: new Date…
     60|     expect((await call(tok, "pay_cash")).data).toMatchObject({ ok: tru…
       |                                                ^
     61|     const kinds = (await rows(vid)).map((r) => r.kind).sort();
     62|     expect(kinds).toEqual(["pay_card", "pay_cash", "waiter"]);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/5]⎯

 FAIL  tests/unit/AS-114-AS-115-service-requests-live.test.ts > F049 create_service_request (živa baza, anon) > test_AS_114_side_effect_other_venue_untouched_and_anon_has_no_direct_access
AssertionError: expected 2 to be 3 // Object.is equality

- Expected
+ Received

- 3
+ 2

 ❯ tests/unit/AS-114-AS-115-service-requests-live.test.ts:85:38
     83|     await call(tokOther, "waiter");
     84|     expect((await rows(otherVid)).length).toBe(1);
     85|     expect((await rows(vid)).length).toBe(3);
       |                                      ^
     86|   });
     87| });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/5]⎯

 FAIL  tests/unit/AS-172-AS-173-service-cooldown-live.test.ts > F093 create_service_request cooldown (živa baza) > test_AS_172_waiter_repeat_within_a_minute_is_rejected_then_allowed_after_a_minute
AssertionError: expected { ok: false, error: 'cooldown', …(1) } to match object { ok: true }
(2 matching properties omitted from actual)

- Expected
+ Received

  {
-   "ok": true,
+   "ok": false,
  }

 ❯ tests/unit/AS-172-AS-173-service-cooldown-live.test.ts:60:46
     58|     expect(await count("waiter")).toBe(1);
     59|     await age(61);
     60|     expect((await call(tok, "waiter")).data).toMatchObject({ ok: true …
       |                                              ^
     61|     expect(await count("waiter")).toBe(2);
     62|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/5]⎯

 FAIL  tests/unit/AS-172-AS-173-service-cooldown-live.test.ts > F093 create_service_request cooldown (živa baza) > test_AS_172_boundary_59_seconds_old_still_blocked
AssertionError: expected 3 to be less than or equal to 2
 ❯ tests/unit/AS-172-AS-173-service-cooldown-live.test.ts:70:61
     68|     const r = await call(tok, "waiter");
     69|     expect(r.data).toMatchObject({ ok: false, error: "cooldown" });
     70|     expect((r.data as { retry_after: number }).retry_after).toBeLessTh…
       |                                                             ^
     71|     expect(await count("waiter")).toBe(1);
     72|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/5]⎯

 FAIL  tests/unit/AS-172-AS-173-service-cooldown-live.test.ts > F093 create_service_request cooldown (živa baza) > test_AS_173_payment_request_repeat_blocked_within_a_minute_allowed_after
AssertionError: expected { ok: false, error: 'cooldown', …(1) } to match object { ok: true }
(2 matching properties omitted from actual)

- Expected
+ Received

  {
-   "ok": true,
+   "ok": false,
  }

 ❯ tests/unit/AS-172-AS-173-service-cooldown-live.test.ts:87:48
     85|     expect((await call(tok, "waiter")).data).toMatchObject({ ok: true …
     86|     await age(61);
     87|     expect((await call(tok, "pay_cash")).data).toMatchObject({ ok: tru…
       |                                                ^
     88|     expect((await call(tok, "pay_card")).data).toMatchObject({ ok: fal…
     89|     await age(61);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/5]⎯


 Test Files  2 failed | 126 passed (128)
      Tests  5 failed | 841 passed (846)
   Start at  18:08:16
   Duration  448.89s (tests 51%, environment 31%, setup 9%, import 8%, worker 1%, transform 1%)

Environment  jsdom was created 128 times · 128.39s total, 31% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

exit 1
```
