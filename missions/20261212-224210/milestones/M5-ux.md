# M5 — UX validation report

_Date: 2026-12-20. Validator: UX subagent. Target: local `npm run dev` (Next 16.5.1, http://localhost:3000) against the real Supabase project, commit 8c5b195._
_Tooling: Playwright (headless Chromium). Guest pages ran at 390x844 with touch, no account. Owner and superadmin changes went through their real panels._
_Test data: throwaway venues `test-ux-m5 *`. All were deleted; a check found 0 test venues and 0 test profiles left._
_Evidence: screenshots are in `missions/20261212-224210/milestones/M5-ux-evidence/`. Notes for every check, including those without a screen, are in `results-ABCD.json` (main run) and `results-DE.json` (service rerun and price checks)._

**Result: 0 FAIL. 43 of 46 assertions PASS in full. AS-130 and AS-131 PASS on the server, and AS-079 is INCONCLUSIVE, because the staff screens are not built until M6.**

"Staff API" means a real staff login calling the API, because `/osoblje` has no order or product controls yet.

| AS | Result | Evidence | Reproduction steps |
|---|---|---|---|
| AS-047 | PASS | `AS-047-disabled-venue.png`, `AS-047-already-open-page-refused.png` | Guest has an item in the cart; superadmin clicks "Isključi". Sending is refused and no order is stored. Reopening shows "Poručivanje trenutno nije dostupno". |
| AS-048 | PASS | `AS-048-re-enabled.png` | Superadmin clicks "Uključi". The same address opens the menu and table, and an order goes through. |
| AS-060 | PASS | `results-ABCD.json` | With the public key, reading orders, items and service requests gives "permission denied". Asking with another device token returns an empty list. |
| AS-061 | PASS | `results-ABCD.json` | With the public key, a direct status update and the status function are both denied. Status stays pending. |
| AS-066 (guest) | PASS | `AS-066-guest-order-after-owner-reorder.png` | Owner moves "Hrana" up; the guest sees Kafa, Hrana, Sokovi. |
| AS-072 (guest) | PASS | `AS-072-new-price.png` | Owner changes 2,00 to 2,70; the guest sees 2,70 € on the next open. |
| AS-074 (guest) | PASS | `AS-074-hidden.png` | Owner hides "Makijato"; it is gone for the guest. |
| AS-075 (guest) | PASS | `AS-075-shown-again.png` | Owner shows it again; the guest sees it. |
| AS-076 | PASS | `AS-100-kafa.png`, `AS-076-price-format.png` | Prices show as "3,50 €" and "1.234,50 €". |
| AS-077 | PASS | `AS-077-old-order-price-kept.png` | Order 2 Burgers at 5,50; owner raises the price to 9,90. The old order still shows 11,00 €. |
| AS-078 | PASS | `AS-078-old-order-after-delete.png` | Owner deletes "Salata"; the old order still shows 1x Salata, 3,25 €. |
| AS-079 | INCONCLUSIVE | `AS-079-unavailable-product.png` | Guest half works: "Nije dostupno" and no add button. The flag was set through the staff API; there is no staff UI (F061, M6). |
| AS-087 | PASS | `AS-087-menu-and-table.png` | Open the table address; venue name, menu and "Sto 1" show. |
| AS-092 (guest) | PASS | `AS-092-inactive-code.png`, `AS-092-already-open-page-refused.png` | Owner deactivates the code. An already open page cannot order; reopening shows "QR kod nije aktivan". |
| AS-093 (guest) | PASS | `AS-093-reactivated-same-code.png` | Owner reactivates it; the same address works and an order goes through. |
| AS-094 | PASS | `AS-094-not-found.png` | An unknown token shows "QR kod nije pronađen". |
| AS-097 | PASS | `AS-097-no-account.png` | The menu opens in a clean browser with no login. |
| AS-098 | PASS | `AS-098-logo-and-colour.png` | The logo loads and the top bar has the venue colour (#1d8a4e). See observation 1. |
| AS-099 | PASS | `AS-099-category-cards.png` | Categories are cards and their images load. See observation 2. |
| AS-100 | PASS | `AS-100-kafa.png`, `AS-100-products-of-category.png` | Tap "Kafa"; its products show name, description and price. Browser back returns to the categories. |
| AS-101 | PASS | `AS-101-empty-and-hidden-absent.png` | An empty category and one with only hidden products do not show. |
| AS-102 | PASS | `AS-102-counter.png` | Each "Dodaj" raises the counter within 1 s. |
| AS-103 | PASS | `AS-103-quantity.png` | Plus and minus change the quantity 1, 3, 2. |
| AS-104 | PASS | `AS-104-removed.png` | "Ukloni" removes the item and the counter drops. |
| AS-105 | PASS | `AS-105-note.png`, `AS-105-limit-200.png` | "bez salate" is saved; 205 typed characters are cut to 200. |
| AS-106 | PASS | `AS-106-cart-overview.png` | Cart shows items, quantities, note and "Ukupno: 14,25 €". |
| AS-107 | PASS | `AS-107-after-reload.png` | After a reload the items, note and total are the same. |
| AS-108 | PASS | `AS-108-empty-cart.png`, `AS-108-empty-request-refused.png` | An empty cart has no send button. A request altered to be empty is refused and nothing is stored. |
| AS-109 | PASS | `AS-109-confirmation.png` | After sending, the confirmation and number show and the cart is 0. Stored items match. |
| AS-110 | PASS | `AS-110-second-order.png` | Send a second order; both belong to the same table and both are listed. |
| AS-111 | PASS | `AS-111-status-1-accepted.png`, `AS-111-status-2-preparing.png`, `AS-111-status-3-ready.png`, `AS-111-status-4-served.png`, `AS-111-live-status-served.png` | With "Moje porudžbine" open, the staff API moves the order through 4 statuses. Each appears without a reload. |
| AS-112 | PASS | `AS-112-rejected-with-reason.png` | The staff API rejects with a reason; the guest sees "Odbijeno" and "Razlog: Nema više čorbe". |
| AS-113 | PASS | `AS-113-other-device-sees-none.png`, `AS-113-own-device-sees-two.png` | A second device at the same table sees no orders; the first sees its two. |
| AS-114 | PASS | `AS-114-waiter-called.png` | "Pozovi konobara" confirms and one request is stored for the table. |
| AS-115 | PASS | `AS-115-card-or-cash.png`, `AS-115-pay-sent.png` | "Želim da platim" offers "Karticom" and "Kešom". Both were sent in the run and stored with the right type. |
| AS-116 | PASS | `AS-116-cart.png`, `AS-116-serbian-with-english-cookie.png` | With the English setting on, the menu, products, cart, payment choice and orders contain no English words. See observation 3. |
| AS-117 | PASS | `AS-117-no-language-switch.png` | All controls on the menu page were listed; none changes the language. |
| AS-118 | PASS | `AS-118-no-in-app-payment.png` | The cart has no payment fields or payment option. |
| AS-120 | PASS | `AS-120-message.png`, `AS-120-after-removal.png` | A product in the cart becomes unavailable. Sending is refused, the message names it, and nothing is stored. |
| AS-121 | PASS | `AS-121-price-field-refused.png`, `AS-121-altered-price-refused.png`, `AS-121-no-price-sent-uses-database.png`, `AS-121-altered-saved-cart.png` | A request with an added price field, or with expected price 0.01, is refused. With no price sent, or with the saved cart changed to 0.01, 2,00 € from the database is stored. |
| AS-130 | PASS (server) / INCONCLUSIVE (staff UI) | `results-ABCD.json` | Staff API rejection with no reason, an empty one, spaces or invisible characters returns `reason_required`. The staff form comes in M6. |
| AS-131 | PASS (server) / INCONCLUSIVE (staff UI) | `results-ABCD.json` | Every tried skip, repeat and backward step between the five non-rejected statuses is refused, as is a direct backward update. The staff buttons come in M6. |
| AS-171 | PASS | `AS-171-four-hour-window.png` | Order times were set in the database: the 4 h 01 min order disappears, the 3 h 55 min one stays. |
| AS-172 | PASS | `AS-172-waiter-locked.png`, `AS-172-waiter-again-after-minute.png` | The button stays locked after a reload and a direct repeat is refused. It unlocks after about 60 s and the second call is stored. |
| AS-173 | PASS | `AS-173-pay-locked.png`, `AS-173-pay-again-after-minute.png` | Both payment buttons lock and a direct repeat is refused. The next request was stored 61 s after the first. |
| AS-176 | PASS | `AS-176-max-20.png` | 22 taps stop at 20 and plus is disabled. A request altered to 21 is refused. |

## Not tested here

- AS-139 (who accepted and served an order) needs the M6 panel.
- AS-070, AS-082 and AS-083 were not repeated. F156 changed only their automated tests; they passed in M4.

## Script corrections during validation

- **AS-173:** the main run recorded one FAIL. The script waited for a button in the payment panel, which closes when the waiter is called. With the panel reopened, the rerun passed. The misleading screenshot was deleted; the FAIL is still in `results-ABCD.json`.
- **AS-121:** the main run's request was refused only because it contained an extra field, so it did not test the price logic. The four checks in `results-DE.json` replace it.

## Observations (not failures)

1. The venue colour appears only as a thin bar. The cart and send buttons stay orange. AS-157 (M7) says the guest menu uses the chosen colour, so decide whether a bar is enough.
2. A category without an image shows a blank grey strip.
3. With the English setting on, the page text is Serbian but the page is marked `lang="en"`. Screen readers may use the wrong voice and browsers may offer translation.
4. The development server logs a Next.js error on `/m/[token]`: "encountered uncached data during prerendering". Pages still worked. It concerns loading speed, so check it with AS-119 (M9).
5. Calling the waiter closes an open payment choice, so the guest must open it again.

## Suggested fixes

- None needed for M5. Observations 1 to 3 are small follow-up candidates.
- Recheck the staff side of AS-079, AS-130 and AS-131 in M6.
