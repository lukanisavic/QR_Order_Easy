# M7 — UX validation report

_Date: 2026-12-22. Validator: UX subagent. Target: local `npm run dev` (http://localhost:3000) against the real Supabase project, commit adcb485._
_Tooling: Playwright (headless Chromium) scripts. Owner, staff, superadmin and guest each ran in a separate browser context. Guests used 390x844 with touch. The QR PDF was downloaded through the UI, then read with pdf-lib and rendered with PyMuPDF._
_Evidence: `missions/20261212-224210/milestones/M7-ux-evidence/`. Raw notes: `results.json` (main run), `results-recheck-paid.json`, `run-main.log`, `run-recheck-paid.log`, `cleanup.json`. Scripts: `scripts/`._
_Test data: venues `test-ux-m7 *`, owner and superadmin users `test-ux-m7-*@example.invalid`, staff `test_ux_m7_*` (staff usernames cannot contain `-`; see note 1). All of it was deleted, and a check found 0 left (see "Test data")._

**Result: 0 FAIL. All 29 behavioural assertions PASS.** AS-067 and AS-068 (category images) were only touched by M7 follow-ups and are M5 assertions, so they were not re-run here.

| AS | Result | Evidence | Reproduction steps |
|---|---|---|---|
| AS-033 | PASS | `AS-033-staff-logged-in.png` | The owner adds staff `test_ux_m7_ana_…` on /panel/zaposleni. In a fresh browser, /prijava with that username (not an email) and the password lands on /osoblje. |
| AS-143 | PASS | `AS-143-form-username-password-only.png`, `AS-143-staff-added.png` | /panel/zaposleni › "Dodaj zaposlenog" has only "Korisničko ime" and "Lozinka" (no email). Submit. It shows "Zaposleni je dodat. …" and a staff profile is created in the owner's venue. See note 2. |
| AS-144 | PASS | `AS-144-taken-sameVenue.png`, `AS-144-taken-otherVenue.png` | Add the same username again. Then add the username of a staff member from a different test venue (B). Both show "Korisničko ime je već zauzeto." and the name still exists only once on the platform. |
| AS-145 | PASS | `AS-145-AS-148-staff-list.png` | After a reload the list shows both staff of venue A (ana, mar). |
| AS-146 | PASS | `AS-146-new-password-dialog.png`, `AS-146-password-saved.png`, `AS-146-old-password-rejected.png`, `AS-146-new-password-works.png` | Row › "Nova lozinka" › enter a new password › "Sačuvaj lozinku". A toast confirms it. Logging in with the old password shows "Pogrešno korisničko ime/email ili lozinka". The new password lands on /osoblje. Staff ana's existing session was also signed out (reloading /osoblje went to /prijava). |
| AS-147 | PASS | `AS-147-removed-list.png`, `AS-147-live-session-after-removal.png`, `AS-147-login-refused.png` | Staff is logged in on /osoblje in another browser. The owner clicks "Ukloni" › "Ukloni zaposlenog". The row disappears. The staff's open session reloads to /prijava, and a new login is refused. The auth account is deleted. |
| AS-148 | PASS | `AS-145-AS-148-staff-list.png` | Owner A's list does not include `test_ux_m7_bob_…`, who is staff of venue B. |
| AS-155 | PASS | `AS-155-settings-before.png`, `AS-155-AS-157-saved.png`, `AS-155-AS-156-AS-157-guest-menu.png` | /panel/podesavanja › change "Naziv lokala" › Sačuvaj. It shows "Podešavanja su sačuvana.". The new name is still there after a reload and appears in the guest menu header. |
| AS-156 | PASS | `AS-156-logo-set.png`, `AS-155-AS-156-AS-157-guest-menu.png` | Choose a PNG in "Dodaj logo". The logo preview loads, and it is still there after a reload. The DB stores a path only (`<venue>/logo/<uuid>.webp`). The guest header shows the logo, loaded from the project's own Storage. |
| AS-157 | PASS | `AS-155-AS-157-saved.png`, `AS-155-AS-156-AS-157-guest-menu.png` | Enter `#aa3300` as the colour › Sačuvaj. The guest menu has `--brand-color: #aa3300`, the accent bar is rgb(170, 51, 0), and so is the cart button. |
| AS-184 | PASS | `AS-184-AS-185-qr-cards.pdf`, `AS-184-AS-185-pdf-page1.png`, `AS-184-AS-185-pdf-page2.png`, `AS-184-download-ui.png` | Venue with 5 tables › /panel/stolovi › download the PDF. It has 2 A4 pages (595x842 pt) with 4 cards on page 1 and 1 on page 2 (counted from card borders, and visible in the render). |
| AS-185 | PASS | same as AS-184 | With a logo set, each card draws the logo: 4 image draws on page 1 and 1 on page 2. No "logo missing" notice appeared. |
| AS-158 | PASS | `AS-158-trial-days-left.png` | Trial ends in 20 days › /panel shows "Proba: preostalo je 20 dana." with no warning. |
| AS-159 | PASS | `AS-159-trial-warning-5-days.png`, `AS-159-trial-warning-7-days.png`, `AS-159-no-warning-9-days.png` | With 5 days and 7 days left, the banner shows "… Proba uskoro ističe. Javite se da lokal ostane aktivan." (state warning). With 9 days left there is no warning. |
| AS-160 | PASS | `AS-160-guest-order-expired-trial.png`, `AS-160-owner-sees-order-expired-trial.png` | The trial ended 3 days ago (status still trial). The owner logs in to /panel and opens /panel/porudzbine. The banner says "Proba je istekla. Lokal radi dok ga administrator ne isključi." The guest order goes through (#1) and the owner sees the card. The venue status stays trial. The only cron jobs are delete-old-orders and purge-cron-history. |
| AS-141 | PASS | `results.json` (AS-141) | 5 served orders in the test venue were dated 2026-11-20 and 2026-12-13. Running `delete_old_orders()` (the same command as cron `delete-old-orders`, `0 2 * * *`, active) deleted those 5 orders and their items. The 6 recent orders were kept. See note 3. |
| AS-142 | PASS | `AS-149-AS-150-AS-151-stats-7d-before-retention.png` / `…-after-retention.png`, `AS-186-stats-prev_month-*-retention.png`, `AS-153-*` | All owner statistics views (counts, average time, all 4 best-seller periods, weekly and monthly charts) were captured before and after the deletion. They are identical, for example "Prošli mjesec": test Kafa Nov 7, test Čaj Nov 3. |
| AS-149 | PASS | `AS-149-AS-150-AS-151-stats-7d-*.png` | Statistika › Broj porudžbina: Danas 4, Ova sedmica 5, Ovaj mjesec 8. That matches the expected values (today: 2 served + 1 pending + 1 live guest order; the rejected one is excluded; plus Mon 21 Dec; plus 3 on 13 Dec). |
| AS-150 | PASS | `AS-149-AS-150-AS-151-stats-7d-after-retention.png` | 12 products were sold today in quantities 12…1. "Posljednjih 7 dana" lists exactly 10, from test Proizvod 01 (12 kom) down to 10 (3 kom). Products 11 and 12 and the rejected item are not shown. |
| AS-151 | PASS | `AS-151-staff-served.png`, stats screenshots | A live guest order was taken through accept › preparing › ready › served in the staff UI. The averages shown (Danas 3.4 min, sedmica 5 min, mjesec 11.5 min) match the values computed from served orders only. |
| AS-152 | PASS | `results.json` (AS-152) | A rejected order today: 30 min wait, "test Odbijeni Specijal" ×20. Today's average is 3.4 min, which is the served-only value (it would be 10 min if the rejected order counted). The item appears in no best-seller list, although at ×20 it would be #1. |
| AS-153 | PASS | `AS-153-stats-monthly-chart-after-retention.png`, `AS-149-AS-150-AS-151-stats-7d-after-retention.png` | After the old orders were deleted, the weekly chart (12 bars) still shows week 2026-11-16 = 2, 2026-12-07 = 3 and 2026-12-21 = 5. The monthly chart shows Nov = 2 and Dec = 8. |
| AS-154 | PASS | `AS-154-home-before-live-order.png`, `AS-154-home-after-live-order.png`, `AS-154-home-after-served.png` | /panel shows Današnje 3 / Aktivne 1 / Prosjek 5 min. After a guest order: 4 / 2. After staff serves it: 4 / 1 / 3.4 min. Each value matches the database. |
| AS-186 | PASS | `AS-186-stats-today-*.png`, `AS-186-stats-month-*.png`, `AS-186-stats-prev_month-*.png` | The period pills are Danas, Posljednjih 7 dana, Ovaj mjesec, Prošli mjesec. "Ovaj mjesec" puts test Pizza Dec13 (15) first, and it is absent from 7 days. "Prošli mjesec" shows only November products. "Danas" excludes yesterday's Sok Dec21. |
| AS-051 | PASS | `AS-051-admin-venue-stats-7d.png`, `AS-051-admin-venue-stats-prev-month.png` | The superadmin opens /admin/lokali/<A>. It shows the same counts, average serve times and top 10 as the owner's view, including "prošli mjesec". |
| AS-052 | PASS | `AS-052-global-stats.png` | /admin shows venues by status: pending 22, trial 22, active 6, disabled 0. Orders on the platform: 28. Both equal the live DB (venue counts by status; sum of `daily_venue_stats.orders_count`) at the same moment. |
| AS-187 | PASS | `AS-187-paid-dialog.png`, `AS-187-recheck-after-save.png`, `AS-187-recheck-card-paid-until.png`, `results-recheck-paid.json` | /admin › search the venue › "Aktivan (plaćen)" › date 27.12.2026 › Sačuvaj. The card shows "Aktivan (plaćen)" and "Plaćeno do: 27. 12. 2026.", and the DB has status active with paid_until 2026-12-27. See note 4 (the main run's script clicked the wrong button). |
| AS-188 | PASS | `AS-188-recheck-expiring-list.png`, `AS-188-recheck-control-plus30.png` | With paid until +5 days, the venue appears in the expiring list as "Plaćeno do: 27. 12. 2026." With paid until +30 days it is not listed. A trial venue with 5 days left is also listed; one with 20 days left is not. |

## Script corrections during validation

- **AS-143:** the main run recorded FAIL because the script counted every `<input>` in the form, including 4 hidden inputs that Next.js adds for the server action. The visible form has only username and password (`AS-143-form-username-password-only.png`). Corrected to PASS.
- **AS-187 / AS-188:** in the main run the script clicked the last button in the "paid" dialog, which is the dialog's X close button, not "Sačuvaj". Nothing was saved, so both were recorded as FAIL. `scripts/recheck-paid.cjs` clicked "Sačuvaj" by name, and both passed (`results-recheck-paid.json`).

## Observations (not failures)

1. Staff usernames only allow `a-z 0-9 . _` (3–30 characters), so the requested `test-ux-m7` prefix could not be used. Staff were named `test_ux_m7_*`, and their internal email is `<username>@staff.qr-order-easy.invalid`.
2. **Decimal separator:** average times show a dot ("3.4 min", "11.5 min"). Serbian normally uses a comma ("3,4 min"). Small localisation issue in the `serveMinutes` formatting.
3. **AS-141:** the validator cannot wait for the 02:00 UTC cron, so it ran `public.delete_old_orders()` itself (service role) after confirming the platform had 0 non-test orders older than 7 days. Running the job early therefore touched only test data. The cron job is registered and active.
4. AS-188's list is titled for trials but also lists paid venues that are about to expire. Each item says which kind it is ("Proba ističe:" vs "Plaćeno do:").
5. The weekly and monthly chart bars have no visible numbers or dates, only `aria-label`/`data-*`, so a sighted owner sees bar heights without values. This is not required by AS-153.
6. In development the dev server log shows Next "instant UI validation" / "uncached data" messages for `/osoblje` and `/m/[token]`. These are dev-mode diagnostics and did not affect behaviour.
7. The platform currently has 22 venues in `pending` status. They are not from this run, but they may be leftovers from registration tests. Worth a check in F124/F178.

## Test data (all deleted)

- Venues (5): A 94260072-0298-4823-9feb-f3911a15a490, B 3756ed7a-6292-4cfc-96c2-c8c059d08356, W dc445682-e867-44d3-80e8-a05171de8a7e, X b15b7a8d-ca0a-40c9-a36c-f17e6f6c7bdf, P f5fd3aaa-a9b8-424c-ab46-109390d1e240. Venue deletion cascaded to their categories, products, tables (6), orders, order items and `daily_venue_stats`/`daily_product_stats` rows.
- Auth users (8): 7 created by the script (owners A/B/W/X, test superadmin, staff bob and staff mar), deleted by cleanup. 1 staff account (ana) was created through the owner UI and deleted by the app's own "Ukloni" flow (AS-147).
- Storage: 1 logo object (`venue-images/<A>/logo/…webp`) deleted.
- Verification (`cleanup.json`): 0 `test-ux-m7%` venues, 0 `test_ux_m7_%` profiles, 0 auth users matching the test email patterns, and 0 orders, stats rows, tables or logo objects for the 5 venue IDs.
- The dev server was stopped (port 3000 free). No browsers are left running.
