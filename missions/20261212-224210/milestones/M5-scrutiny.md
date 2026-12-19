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
