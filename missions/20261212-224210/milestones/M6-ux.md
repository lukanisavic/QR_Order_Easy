# M6 — UX validation report

_Date: 2026-12-21. Validator: UX subagent. Target: local `npm run dev` (Next 16.5.1, http://localhost:3000) against the real Supabase project, commit 6971e2c._
_Tooling: Playwright (headless Chromium) scripts. Staff, owner and guest each ran in a separate browser context. Guests used 390x844 with touch. Sound was checked by recording each `AudioBufferSourceNode.start()` call (buffer length) in the staff page._
_Evidence: `missions/20261212-224210/milestones/M6-ux-evidence/`. Raw notes: `results.json` (main run), `results-recheck.json`, `results-owner-recheck.json`, `run-main.log`, `run-recheck.log`. Scripts: `scripts/`._
_Test data: venues `test-ux-m6 *`, users `test-uxm6-*@example.invalid`. Everything was deleted; a check found 0 venues and 0 profiles left (see "Test data" below)._

**Result: 0 FAIL. All 26 behavioural assertions PASS. AS-180 is N/A (retired) and AS-165 is not behavioural.**

| AS | Result | Evidence | Reproduction steps |
|---|---|---|---|
| AS-038 | PASS | `AS-038-staff-to-panel-stolovi.png`, `results.json` | Log in as staff. Open /panel, /panel/proizvodi, /kategorije, /stolovi (QR), /zaposleni, /statistika, /podesavanja and /panel/porudzbine. Each one redirects to /osoblje. |
| AS-079 | PASS | `AS-079-staff-marked-unavailable.png`, `AS-079-guest-sees-unavailable.png` | Staff › Proizvodi › Burger › "Označi da nema". The state changes to "Trenutno nema". The guest menu shows "Nije dostupno" for Burger with no add button. |
| AS-080 | PASS | `AS-080-recheck-guest.png`, `AS-080-recheck-staff.png`, `results-recheck.json` | Staff switches Burger back to "Ima". The guest reopens the menu after 1.3 s and the add button is back. See observation 2 for the main-run miss. |
| AS-081 | PASS | `AS-081` entry in `results.json`, `AS-079-staff-marked-unavailable.png` | The staff product row has one control only, the availability toggle. A staff login with the public key tried direct updates. Price, name and category were refused ("Zaposleni smije mijenjati samo \"nema trenutno\""). Delete affected 0 rows. The product stayed Burger, 5,50 €, same category. |
| AS-122 | PASS | `AS-122-AS-123-order-card.png` | Staff /osoblje is open with Realtime connected. A guest sends an order. The card appeared 6 ms after the guest confirmation, with no page navigation (navigation entries 1 → 1). |
| AS-123 | PASS | `AS-122-AS-123-order-card.png` | The card shows "Sto 1", "2× Espresso" with "bez šećera", "1× Sok", "Napomena: Žurimo, hvala" and "Ukupno: 6,50 €". |
| AS-124 | PASS | `AS-124-recheck-start.png`, `AS-124-recheck-end.png`, `results-recheck.json` | Leave the panel open with no reload. The label went "upravo sada" → "prije 1 minut" (at 75 s) → "prije 2 minuta" (at 135 s). See observation 1. |
| AS-125 | PASS | `results.json` (soundsAfterOrder) | After clicking "Uključi zvuk", a new order played the order sound (buffer 33597 samples, 0.70 s). |
| AS-126 | PASS | `AS-126-muted-state.png`, `AS-126-muted-order-arrives.png`, `AS-126-unmuted-request-sounds.png`, `AS-126-recheck-muted-after-reload.png` | Click "Isključi zvuk". The bar shows muted, and an incoming order plays 0 sounds. Muted is still set after a reload. Click "Uključi zvuk" and the next waiter call plays a sound. |
| AS-127 | PASS | `AS-127-volume-40-after-reload.png` | Set the slider to 40. localStorage has `{"muted":false,"volume":0.4}`. After a reload, and in a new tab in the same browser, the slider shows 40. Another device (a separate context) has no stored value. |
| AS-128 | PASS | `AS-128-sound-not-active.png`, `AS-128-sound-active.png` | On first open the bar says "Zvuk nije aktivan" with the "Uključi zvuk" button. After a click it says "Zvuk je uključen" and a test sound plays. |
| AS-129 | PASS | `AS-129-accepted.png`, `AS-129-recheck-actor-accepted-by.png`, `AS-139-owner-history-recheck.png` | Staff test-Ana clicks "Prihvati". The status becomes "Prihvaćeno" and the database has accepted_by = Ana and accepted_by_name "test-Ana". The owner history shows "Prihvatio: test-Ana". See observations 3 and 4. |
| AS-130 | PASS | `AS-130-reject-needs-reason.png`, `AS-130-after-reject.png` | "Odbij" opens a dialog. Confirm is disabled when the reason is empty or only spaces, and the order stays pending. With "Nema više burgera" it is rejected and the reason is stored. The card leaves both staff panels. |
| AS-131 | PASS | `AS-131-ready-only-next-button.png`, `results.json` | Each state shows exactly one forward button: Prihvati → "Počni pripremu" → "Spremno" → "Posluženo". There is no backward control. A direct staff update from served to ready was refused ("Nedozvoljen prelaz statusa: served -> ready"). |
| AS-132 | PASS | `AS-132-other-panel-accepted.png`, `AS-132-other-panel-preparing.png`, `AS-132-recheck-other-panel-accepted.png`, `results-recheck.json` | Two staff accounts are logged in side by side. Over 12 transitions (3 orders × 4 steps), the other panel updated 0.68–1.81 s after the click, and 2–500 ms after the actor's own panel. See observation 5. |
| AS-133 | PASS | `AS-133-waiter-call-in-list.png`, `AS-133-AS-190-requests.png` | The guest calls the waiter. Within 0.2 s an amber "Pozivi i plaćanje" card shows "Sto 1 / Poziv konobara" above the orders on the same Aktivne screen. A sound plays, and pay requests also play one. |
| AS-134 | PASS | `AS-134-all-resolved.png` | Click "Riješeno" on each of 3 requests. Each card disappears, and resolved_at and resolved_by_name are stored. |
| AS-135 | PASS | `AS-135-tables-with-activity.png` | Stolovi shows "Sto 1: Poziv konobara, Plaćanje karticom", "Sto 2: 1 porudžbina, Plaćanje gotovinom" and "Sto 3: Slobodan". |
| AS-136 | PASS | `AS-136-table2-still-busy-order-open.png`, `AS-136-all-tables-free.png` | After the requests are resolved, Sto 1 shows "Slobodan" and Sto 2 still has "1 porudžbina". Serve order #3 (the rejected #2 does not count). All 3 tables show "Slobodan" without a reload. |
| AS-137 | PASS | `AS-137-history.png` | Istorija shows served #1 and #3 from today and the one served 6 days ago. It does not show the one served 8 days ago or the rejected #2. |
| AS-138 | PASS | `AS-138-owner-active-recheck.png`, `AS-138-owner-tables-recheck.png`, `AS-138-owner-products-recheck.png`, `AS-138-owner-accepts.png` | The owner's Porudžbine has the tabs Aktivne / Stolovi / Istorija / Proizvodi with the same data and controls. The owner accepted an order ("Prihvatio: test-Vlasnik"). See observation 6. |
| AS-139 | PASS | `AS-139-owner-history-recheck.png` | The owner's Istorija card shows "Prihvatio: test-Ana · Poslužio: test-Marko". |
| AS-140 | PASS | `AS-140-phone-390.png`, `AS-140-tablet-820.png`, `AS-140-desktop-1440.png`, `AS-140-orders-phone.png`, `AS-140-orders-tablet.png` | At 390, 820 and 1440 px there is no horizontal page overflow and the nav is visible. The order and request buttons are 44 px tall and full-width on a phone. See observation 7. |
| AS-174 | PASS | `AS-174-order-note.png`, `AS-174-note-limit-200.png` | The cart has one order note field. Typing 205 characters keeps 200. |
| AS-175 | PASS | `AS-122-AS-123-order-card.png` | The staff card shows "Napomena: Žurimo, hvala", and so does the history card. |
| AS-177 | PASS | `AS-177-venueB-today-first.png`, `results.json` | Venue A today: #1, #2. Venue B has 3 orders created yesterday (#1–#3, order_day 2026-12-20), and the guest's first order today is #1. |
| AS-178 | PASS | `AS-178-guest-confirmation.png`, `AS-178-guest-my-orders.png`, `AS-178-staff-numbers.png` | The guest confirmation shows "Broj porudžbine #1". "Moje porudžbine" shows #2 and #1, and the staff cards show #1 and #2. |
| AS-179 | PASS | `results.json` (AS-179) | The order sound uses a 33597-sample buffer. The waiter call, card payment and cash payment each played a different 31680-sample buffer. |
| AS-190 | PASS | `AS-133-AS-190-requests.png` | Card: "Sto 1 / Plaćanje karticom". Cash: "Sto 2 / Plaćanje gotovinom". The cards have no "€", no amount and no `request-total` element. |
| AS-180 | N/A (retired) | — | Retired by user decision (FUNKCIONALNE-ODLUKE.md "Izmjena odluke 8") and replaced by AS-190. Not checked. |
| AS-165 | Not behavioural | — | Line-coverage threshold. It cannot be seen in the UI and belongs to scrutiny. |

## Script corrections during validation

The main run (`results.json`, `run-main.log`) recorded several FAILs. Each came from the script, not the app:
- **AS-129, AS-132 (accept step), AS-138:** the script waited for the label "Primljeno", but the UI says "Prihvaćeno". The database and screens confirm the accept worked. The recheck measured AS-132 with the correct label.
- **AS-124:** the script checked at 65 s, but the label refreshes every 30 s. The recheck watched for 135 s and saw it change (observation 1).
- **AS-126:** the script read the bar right after the reload, while it still showed "off" for a moment before localStorage loaded. The recheck sampled every 500 ms: off → muted.
- **AS-080:** see observation 2.
- Full-page screenshots `AS-138-owner-active.png` and `AS-139-owner-history-who.png` came out blank, even though the script had just read the cards. They were retaken as viewport screenshots (`*-recheck.png`). Opening Aktivne through the tab link showed the card within 0.5 s.

## Observations (not failures)

1. **AS-124:** time-ago updates every 30 s, so "prije 1 minut" can appear up to 30 s late (seen at 75 s).
2. **AS-080:** the staff toggle updates its label before the server confirms. In the main run the guest page was opened at that moment and still showed "Nije dostupno". In the recheck the database caught up 0.4 s after the label, and the guest saw the product available on the first try at 1.3 s.
3. **AS-129 wording:** the assertion says "status Primljeno", but the staff UI says "Prihvaćeno" (`messages/sr.json` StaffOrders). The meaning is the same. Decide whether the wording must match.
4. The staff panel does not show "Prihvatio: …" on active cards for staff. The owner's view does (`order-accepted-by`), and history shows both names. AS-129 asks only that it be recorded, which it is.
5. **AS-132:** in the main run, with three browser contexts, one transition reached the other panel 2.08 s after the click ("U pripremi"). That time includes the actor's own server call (0.5–1.3 s). In the recheck all 12 transitions were under 1.81 s.
6. The owner's Porudžbine area has its own sound bar. Sound must be turned on separately there (the same browser rule as for staff).
7. On a 390 px phone the staff nav's "Moj nalog" link is cut off at the right edge (`AS-140-orders-phone.png`). The page itself does not overflow, so the nav row probably scrolls sideways. Small polish item.

## Suggested fixes

- None needed for M6. Optional: show "Prihvatio" on staff cards too (obs. 4), refresh time-ago every 10–15 s (obs. 1), keep "Moj nalog" fully visible on phones (obs. 7), and align the "Primljeno"/"Prihvaćeno" wording (obs. 3).

## Test data (all deleted)

- Run 0 (stopped at setup, evidence folder missing): venues 4f66018a-4146-4a6e-bdbe-6b389c66e9c9, 4a10d992-f9ea-4186-9d53-d6fe42bfb201; users 32e06002-8589-4bb4-8a36-8cbcb695ad0a, 54938009-e0cf-44df-a441-9ee5db21a8f7, 4c1e28bd-5751-4661-a35c-7ae379512beb.
- Main run: venues 5bbdd818-7f70-4d19-b581-af527b29df27, b2a26e4c-1c08-4b5f-ad22-3eb7ac487d05; users ed38d90f-5768-4c46-bbdb-088f20606c16, 6e449a93-1469-47ee-86e8-15eddd0828d3, e9a1a1a4-6183-4980-8392-b3851070dab6.
- Recheck: venue 4746ac4e-8d86-4fa5-a266-64063ed3d858; users 61d0f5bc-f11b-4a11-9576-f1fae2a03ee1, f2ee1871-7f88-4c23-8f79-7cc907658f18, 41432548-9fd0-4c02-a31f-58b018cfa3a1.
- Owner recheck: venue 6bf20b6a-c7e6-4677-b607-a2b743863799; users 1959bba6-10c8-4dfb-8249-e084679b7b19, 2efe6b3a-bfc7-48cd-b812-72c4b3b115b3, 840e0546-7698-4315-990b-d15d2b09526f.
- Cleanup logs: `cleanup.json`, `recheck-cleanup.json`, `owner-recheck-cleanup.json`. Each reports 0 `test-ux-m6%` venues and 0 `test.uxm6%` profiles left.

The dev server was stopped after validation (port 3000 is free).
