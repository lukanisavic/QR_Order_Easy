# M3 — UX validation report

_Date: 2026-12-13. Validator: UX subagent. Target: local `npm run dev` (Next 16.5.1, http://localhost:3000) at commit `500ec96`, against the real Supabase project._
_Tooling: Playwright (Chromium, headless, browser locale `en-US`). The driver script seeds throwaway fixtures with the secret key: venues `test-ux-m3 <sfx> *` (1 trial venue with a category, product and table; 2 pending; 1 trial ending in 3 days; 1 trial ending in 20 days), plus a superadmin, owners and a staff user `tux.m3*@example.invalid`. It drives the UI, then deletes every fixture. After each run, a check confirmed 0 leftover `test-ux-m3%` venues and 0 `tux.m3%` profiles._
_Evidence directory: `missions/20261212-224210/milestones/M3-ux-evidence/`. `trace-run2.json` is the authoritative run (all screenshots come from it). `trace-run1.json` is an earlier run that had three script problems, explained under "Run notes". `AS-037-raw-html-scan.json` and `AS-037-raw-owner-admin-novi.html` come from a separate raw-HTML leak scan._

## Scope

M3 assertions from plan.md: AS-030, AS-037, AS-038, AS-040, AS-041, AS-042, AS-043, AS-044, AS-045, AS-046, AS-048, AS-049, AS-050, AS-053, AS-056, AS-169.
- **AS-169** (build, lint and typecheck pass) is not user-observable, so it was left to scrutiny.
- All other assertions are behavioural and were exercised.

## Result summary

| AS | Result | Evidence | Reproduction |
|---|---|---|---|
| AS-030 | PASS | `AS-041-admin-overview.png`, `trace-run2.json` | On `/prijava`, enter the superadmin's username and password, then click "Prijavi se". The user lands on `/admin` with the heading "Superadmin panel". (The owner and new-owner username logins in AS-043/AS-050 also land on `/panel`.) |
| AS-037 | PASS | `AS-037-owner-admin-lozinka-attempt.png`, `AS-037-staff-admin-novi-attempt.png`, `AS-037-raw-html-scan.json`, `AS-037-raw-owner-admin-novi.html` | Log in as an owner and open `/admin`, `/admin/lokali`, `/admin/lokali/novi` and `/admin/lokali/<id>/lozinka`. Every one ends on `/panel`. As staff, the same 4 paths end on `/osoblje`. No admin text is rendered. The raw HTML (HTTP 200 with a streamed redirect) has no venue data, no `venue-card`, `create-venue-form`, `reset-password-form` or `admin-nav` markup, and no `data-area="admin"`. See observation 1 about i18n strings. |
| AS-038 | PASS | `AS-038-staff-owner-pages-attempt.png`, `AS-038-staff-panel-qr.png`, `trace-run2.json` | As staff, open `/panel`, `/panel/proizvodi`, `/panel/kategorije`, `/panel/stolovi`, `/panel/zaposleni`, `/panel/statistika` and `/panel/podesavanja`. Each redirects to `/osoblje` ("Panel osoblja"). `/panel/qr` gives the stock 404 because the route does not exist yet (M4), so nothing leaks. Check again in M4 once the owner pages and QR pages exist. |
| AS-040 | PASS | `AS-040-reset-page.png`, `AS-040-reset-success.png`, `AS-040-old-password-rejected.png`, `AS-040-new-password-login.png`, `trace-run2.json` | As superadmin, click "Nova lozinka vlasnika" on the card (`/admin/lokali/<id>/lozinka`). Fill in "Nova lozinka" and "Ponovite novu lozinku", click "Postavi lozinku", then "Da, postavi". "Nova lozinka je postavljena…" is shown. The owner's open browser session, which was on `/panel` just before, is sent to `/prijava` on the next navigation (F130 revocation works). The old password fails with the generic error, and the new password logs in to `/panel`. |
| AS-041 | PASS | `AS-041-admin-overview.png`, `AS-041-card.png` | Open `/admin` as superadmin. Each venue is a card with the name, a status badge ("Proba", "Na čekanju", …) and "Proba ističe: <date>" (or "nema probe"). All 5 fixtures were rendered. |
| AS-042 | PASS | `AS-042-pending-section.png`, `trace-run2.json` | On `/admin`, pending venues are in their own "Na čekanju (N)" section above "Svi lokali". Each pending card has a red "Na čekanju" badge, the amber text "Čeka odobrenje" and a 2px amber ring (computed box-shadow checked). |
| AS-043 | PASS | `AS-043-owner-before-approval.png`, `AS-043-approved-toast.png`, `AS-043-owner-after-approval-panel.png` | Log in as the owner of a pending venue: the owner lands on `/na-cekanju`. As superadmin, click "Odobri" on that card. The toast "…je odobren. Probni period od 30 dana je počeo." is shown. The owner's existing session then opens `/panel` ("Panel lokala"), and a fresh login also lands on `/panel`. |
| AS-044 | PASS | `AS-044-approved-card.png`, `trace-run2.json` | After approval, the card moves to "Svi lokali" with the badge "Proba" and "Proba ističe: 12. 1. 2027." (approval date 13. 12. 2026 + 30 days). In the DB, `trial_ends_at` is exactly 30.000 days after the approval moment. |
| AS-045 | PASS | `AS-045-reject-dialog.png`, `AS-045-after-reject-overview.png`, `AS-045-rejected-owner-login.png` | As superadmin, click "Odbij" on a pending card. The confirmation dialog "Odbiti zahtjev?" appears; click "Da, odbij". The card shows "Odbijen". When the rejected owner logs in, they land on `/na-cekanju` with "Zahtjev nije odobren … pristup panelu nije moguć". `/panel`, `/panel/proizvodi`, `/osoblje` and `/admin` all stay on `/na-cekanju`. This also closes the "superadmin can reject" half that was deferred from M2. |
| AS-046 | PASS | `AS-046-disable-dialog.png`, `AS-046-card-disabled.png`, `AS-046-owner-disabled.png`, `trace-run2.json` | As superadmin, click "Isključi" on a trial venue. The dialog says that all data is kept; click "Da, isključi". The badge shows "Isključen". The owner and staff are sent to `/iskljucen`. The category, product and table token counts are identical before and after (1/1/same token). |
| AS-048 | PASS (owner and staff half). The QR clause is INCONCLUSIVE until M5. | `AS-048-card-reenabled.png`, `AS-048-owner-panel-after-reenable.png`, `AS-048-staff-panel-after-reenable.png`, `trace-run2.json` | On the disabled venue, click "Uključi". The badge goes back to "Proba", with the original trial end date kept. The owner's `/panel` renders "Panel lokala" and staff `/osoblje` renders "Panel osoblja". With the owner's own JWT (publishable key), the venue's category (1), product (1) and table token come back, and the token is identical to the one before disabling. **Not reachable:** "existing printed QR codes work" needs the guest route `/m/[token]`, which does not exist until M5 (F040/F088). The orchestrator should keep this open. |
| AS-049 | PASS | `AS-049-paid-dialog.png`, `AS-049-card-paid.png`, `trace-run2.json` | Click "Aktivan (plaćen)" on a card, pick a date (+60 days) and click "Sačuvaj". After a reload, the card badge reads "Aktivan (plaćen)" and shows "Plaćeno do: 11. 2. 2027.". The DB has status `active` and `paid_until` = the chosen date. The owner still reaches `/panel`. See observation 2. |
| AS-050 | PASS | `AS-050-create-form.png`, `AS-050-create-success.png`, `AS-050-new-venue-card.png`, `AS-050-new-owner-panel.png` | In the admin nav, click "Novi lokal" (`/admin/lokali/novi`). Fill in the venue name, owner username, email and password, then click "Kreiraj lokal". "Lokal je kreiran i odobren. Vlasnik se može prijaviti." is shown. The new card shows "Proba", ending in 30 days. The new owner logs in by username and lands directly on `/panel` (not `/na-cekanju`). |
| AS-053 | PASS | `AS-053-expiring-list.png`, `trace-run2.json` | `/admin` shows "Ističe u narednih 7 dana (N)". The fixture whose trial ends in 3 days is listed with "Proba ističe: 16. 12. 2026.". The two trials ending in 20 days are not listed. |
| AS-056 | PASS | `AS-056-search-djurdja.png`, `AS-056-search-no-results.png`, `trace-run2.json` | In the "Pretraži po nazivu" box, type a part of a name and click "Traži" (`/admin?q=…`). Only matching cards are shown. The search ignores case and diacritics: "djurdja" and "ĐURĐA" find "Đurđa Ističe", "Čaršija" finds "Čaršija Odbij", and "ALFA" finds "Alfa Kafe". A nonsense query shows "Nema lokala koji odgovaraju pretrazi.". See observation 3. |

**Behavioural totals: 15 PASS (AS-048 with its QR clause INCONCLUSIVE, deferred to M5), 0 FAIL.** AS-169 is not behavioural and is left to scrutiny.

## Observations (not failures)

1. **Every page ships the whole translation bundle, admin strings included.** The raw HTML of public `/prijava` and `/`, and of wrong-role `/admin/*` responses, contains admin UI strings such as "Kreiraj lokal" and "Svi lokali" (the `NextIntlClientProvider` messages). No admin data or markup leaks, so AS-037 holds. But it discloses the admin UI wording and adds weight to every page. Consider passing only the namespaces each area needs (for example `pick(messages, [...])` per layout).
2. **A paid card still shows the old trial line.** A venue marked "Aktivan (plaćen)" still shows "Proba ističe: 2. 1. 2027." next to "Plaćeno do: 11. 2. 2027." (`AS-049-card-paid.png`). This is confusing. It would be better to hide the trial line when status is `active`. Similarly, a rejected card shows "Proba ističe: nema probe".
3. **Search maps đ to "dj" only.** "durda" does not find "Đurđa", but "djurdja" and "Đurđa" do. Many users type "Đ" as plain "D", so a fallback that also folds đ to d would help. This is cosmetic, because the assertion only requires search by name.
4. **Dev server warnings remain.** Over the run, `next dev` logged about 196 error lines: 60× "An error occurred while attempting to validate instant UI … NEXT_REDIRECT" (on `/admin`, `/panel` and `/admin/lokali/*` during wrong-role redirects), and 12× `/na-cekanju` "encountered the unstable value `Date.now()` while prerendering". This shows up as the red "1 Issue" dev badge (`AS-045-rejected-owner-login.png`). The `/na-cekanju` `Date.now()` warning was reported in M2 and is still there. It had no effect on behaviour.
5. **Leftover data in the shared DB.** The real project holds 10 venues outside these fixtures, all `pending`: 1 named `test-f15…` (a leftover test fixture) and 9 others. They make the superadmin "Na čekanju" count read 10 before fixtures. Worth a cleanup before real users.
6. **Wrong-role access returns a streamed redirect.** It comes back as HTTP 200 with no `Location` header, plus a client/meta redirect. Behaviour is correct. This is only a note for anyone writing `maxRedirects: 0` checks.

## Suggested fixes

- Hide "Proba ističe" on cards with status `active`, `rejected` or `disabled` (or relabel it), in `src/components/admin/venue-card.tsx` / `venues-section.tsx`.
- Make `normalizeSearch` also match "d" for "đ" (for example, compare both the dj-folded and d-folded forms).
- Scope the client i18n messages per area.
- Move the `Date.now()` read on `/na-cekanju` behind `connection()`, as was done for the admin layout.

## Run notes

- `trace-run1.json` had three validator script problems. These are not app bugs:
  - (a) the search query "durda" (see observation 3);
  - (b) an AS-045 body check against a missing `<main>` element;
  - (c) `supabase.auth.signOut()` defaults to **global** scope, so the owner-JWT probe in AS-048 logged out the owner's browser session. That made AS-049's "owner still on /panel" check (and AS-040's session-revocation check) unreliable.
- All three were fixed in run 2 (`signOut({ scope: "local" })`), and run 2 passed every check.
- In run 2, the AS-037 HTML regex was too broad and matched the i18n bundle strings. The separate scan in `AS-037-raw-html-scan.json` checks data and markup markers one by one, and all of them are false.

## Environment notes

- Boot: `npm run dev` was ready in under 1 s. The server I started (PID 23304 and its child) was stopped after validation, and port 3000 is free.
- No credentials appear in this report or in the evidence files. Fixture passwords were throwaway, and the fixture users were deleted.
