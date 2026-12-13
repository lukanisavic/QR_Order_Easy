# M2 — UX validation report

_Date: 2026-12-13. Validator: UX subagent. Target: local `npm run dev` (Next 16.5.1, http://localhost:3000) at commit `6c18775`, against the real Supabase project._
_Tooling: Playwright (Chromium, headless, browser locale `en-US` to test the worst case for the Serbian default). Script: seeds throwaway fixtures with the secret key (venues `test-ux-m2 *` with status active/active/disabled/rejected; superadmin, owner and staff users `tux.*@example.invalid`), drives the UI, then deletes every fixture. A check after the run confirmed that 0 fixture venues, profiles or auth users were left._
_Evidence directory: `missions/20261212-224210/milestones/M2-ux-evidence/`. Step traces: `trace-run1.json` (full run, including registration) and `trace-run2.json` (second run without the registration section; it fixed two script problems: a label selector for the English login page, and recording the HTTP status for AS-037)._

## Result summary

| AS | Result | Evidence | Reproduction |
|---|---|---|---|
| AS-024 | PASS | `M2-ux-evidence/AS-024-register-form.png`, `trace-run1.json` | Open `/registracija`. The form has exactly 4 visible inputs: Korisničko ime (text), Email (email), Lozinka (password), Naziv lokala (text). There are no selects or textareas. |
| AS-025 | PASS | `M2-ux-evidence/AS-025-duplicate-username.png` | Register with the username of an existing owner and a new email. The page stays on `/registracija` and shows the alert "Korisničko ime je već zauzeto." |
| AS-026 | PASS | `M2-ux-evidence/AS-026-duplicate-email.png` | Register with a new username and the email of an existing owner. The alert "Nalog sa ovim emailom već postoji." is shown and the page stays on `/registracija`. |
| AS-027 | PASS | `M2-ux-evidence/AS-027-short-password.png` | Register with the 7-character password `kratka7`. The alert "Lozinka mora imati najmanje 8 znakova." is shown and no account is created. |
| AS-028 | PASS | `M2-ux-evidence/AS-028-after-register.png`, `trace-run1.json` | Submit a valid registration. The user is signed in immediately and lands on `/na-cekanju`. There is no "confirm your email" step, and the auth user's `email_confirmed_at` is already set. |
| AS-029 | PASS | `M2-ux-evidence/AS-029-pending-after-register-panel-attempt.png`, `M2-ux-evidence/AS-029-pending-after-login.png` | After registering, `/panel`, `/panel/proizvodi`, `/osoblje` and `/admin` all go to `/na-cekanju` ("Vaš lokal čeka odobrenje"). Log out, then log in again by email: the user lands on `/na-cekanju`, and `/panel` and `/panel/stolovi` still go to `/na-cekanju`. |
| AS-030 | PASS | `M2-ux-evidence/AS-030-owner-login-username.png`, `M2-ux-evidence/AS-034-staff-login.png` | On `/prijava`, log in with a username and the password. Owner goes to `/panel`, superadmin to `/admin`, staff to `/osoblje`. |
| AS-031 | PASS | `M2-ux-evidence/AS-031-superadmin-login-email.png`, `trace-run2.json` | Log in with an email and the password. Owner goes to `/panel` and superadmin to `/admin`. |
| AS-032 | PASS | `M2-ux-evidence/AS-032-wrong-password-existing-user.png`, `M2-ux-evidence/AS-032-unknown-user.png` | Try three logins: an existing username with a wrong password, an unknown username, and an unknown email. Each time the identical message "Pogrešno korisničko ime/email ili lozinka" is shown and the page stays on `/prijava`. |
| AS-034 | PASS | `M2-ux-evidence/AS-031-superadmin-login-email.png`, `M2-ux-evidence/AS-030-owner-login-username.png`, `M2-ux-evidence/AS-034-staff-login.png` | Log in as superadmin, then owner, then staff. They land on `/admin` ("Superadmin panel"), `/panel` ("Panel lokala") and `/osoblje` ("Panel osoblja"). |
| AS-035 | PASS | `M2-ux-evidence/AS-035-after-logout.png` | Log in as owner, click "Odjavi se", then open `/panel` and `/nalog`. Both redirect to `/prijava`. |
| AS-036 | PASS | `M2-ux-evidence/AS-036-loggedout-redirect.png`, `trace-run*.json` | In a fresh context, open `/admin`, `/panel`, `/osoblje`, `/panel/proizvodi` and `/nalog`. Each goes to `/prijava?next=<path>`. `/na-cekanju` and `/iskljucen` go to `/prijava`. |
| AS-037 | PASS | `M2-ux-evidence/AS-037-owner-admin-attempt.png`, `trace-run2.json` | As owner, `/admin` redirects to `/panel`. As staff, `/admin` redirects to `/osoblje`. `/admin/lokali` returns 404 for both because that page is not built yet (it comes in M3). This should be checked again once real superadmin sub-pages exist. |
| AS-038 | PASS | `M2-ux-evidence/AS-038-staff-owner-page-attempt.png` | As staff, open `/panel/proizvodi`, `/panel/kategorije`, `/panel/stolovi`, `/panel/zaposleni`, `/panel/statistika`, `/panel/podesavanja` and `/panel`. Every one redirects to `/osoblje`. |
| AS-039 | PASS | `M2-ux-evidence/AS-039-owner-disabled-after-login.png`, `M2-ux-evidence/AS-039-staff-disabled-after-login.png` | Log in as the owner, and separately as a staff member, of a venue with status `disabled`. Both land on `/iskljucen` ("Lokal je isključen — kontaktirajte nas", with contact links). `/panel`, `/panel/proizvodi`, `/osoblje` and `/nalog` all go back to `/iskljucen`. |
| AS-045 | PASS (partial: the rejected-owner half) | `M2-ux-evidence/AS-045-owner-rejected-after-login.png` | Log in as the owner of a venue with status `rejected` (set through the DB, because the superadmin reject button is M3). The owner lands on `/na-cekanju` with "Zahtjev nije odobren". `/panel`, `/panel/proizvodi`, `/osoblje` and `/nalog` all stay on `/na-cekanju`. The "superadmin can reject" half must be checked in M3. |
| AS-161 | PASS | `M2-ux-evidence/AS-161-account-page.png`, `M2-ux-evidence/AS-161-after-change.png`, `M2-ux-evidence/AS-161-login-with-new-password.png` | As owner, open `/nalog` and fill in the current, new and confirmation passwords, then submit. "Lozinka je promijenjena." is shown. Log out. Logging in with the old password fails with the generic message, and logging in with the new password lands on `/panel`. |
| AS-162 | PASS | `M2-ux-evidence/AS-030-owner-login-username.png`, `M2-ux-evidence/AS-031-superadmin-login-email.png`, `M2-ux-evidence/AS-034-staff-login.png` | With browser locale `en-US` and no cookie, all three panels render with `<html lang="sr-Latn">` and Serbian text ("Panel lokala", "Superadmin panel", "Panel osoblja", "Promijeni lozinku", "Odjavi se"). |
| AS-163 | PASS | `M2-ux-evidence/AS-163-panel-english.png`, `M2-ux-evidence/AS-163-english-after-relogin.png`, `trace-run2.json` | In `/panel`, click "English". The page switches to `lang="en"` ("Venue panel", "Change password", "Log out"). It stays English after a reload, on navigation to `/panel/podesavanja`, on the login page after logout, and after logging in again. The `NEXT_LOCALE=en` cookie is about 1 year long. Clicking "Srpski" switches back. |
| AS-057 | PASS (API probe) | `trace-run2.json` (`AS-057`) | Sign in as owner A with the publishable key through supabase-js, then `select` orders where `venue_id = B`. A seeded order exists in B, and the query returns 0 rows. |
| AS-058 | PASS (API probe) | `trace-run2.json` (`AS-058`) | As owner A, try update and delete on a product and a category of venue B. Each call affects 0 rows. Read back with the secret key: the product price is still 3.50 and the names are unchanged. |
| AS-059 | PASS (API probe) | `trace-run2.json` (`AS-059`) | As staff of A, `select` orders and tables of venue B. Both return 0 rows. |
| AS-060 | PASS (API probe, current state) | `trace-run2.json` (`AS-060`) | With the anon (publishable) key, `select` on orders returns "permission denied for table orders". The guest order-tracking flow is not built yet, so check again when guest ordering ships. |
| AS-061 | PASS (API probe) | `trace-run2.json` (`AS-061`) | With the anon key, update the status of an order to `served`. The call returns permission denied, and the order status stays `pending`. |
| AS-062 | PASS (API probe) | `trace-run2.json` (`AS-062`) | With the anon key, `select` on profiles and venues returns permission denied for both. |
| AS-081 | PASS (API probe) | `trace-run2.json` (`AS-081`) | As staff of A, update price, name and category of an A product. It is rejected with "Zaposleni smije mijenjati samo \"nema trenutno\"". A delete affects 0 rows. Read back: price 2.00, name unchanged. |

**Behavioural totals (UI flows): 19 PASS, 0 FAIL, 0 INCONCLUSIVE.** The 7 DB-isolation assertions (AS-057..062, AS-081) cannot be seen in the UI. They were also probed directly against the API as real signed-in users, and all 7 passed. The full RLS coverage for them belongs to scrutiny.

## Observations (not failures)

1. **Dev-mode "1 Issue" badge and Cache Components warnings.** The dev server logged about 197 prerender warnings: `/prijava` reads `searchParams` outside `<Suspense>` ("encountered URL data during prerendering"), and `/na-cekanju`, `/panel`, `/osoblje`, `/admin` and `/panel/*` read `Date.now()` while prerendering ("blocking-prerender-current-time"). They had no effect on behaviour, but they show up as the red "1 Issue" badge in the dev overlay (see `AS-039-*.png`, `AS-163-*.png`), and they may matter for `next build` with Cache Components enabled.
2. **The stock 404 page is still not themed or translated** (`AS-037-owner-admin-attempt.png`, white English "This page could not be found."). This is the same as M1 observation 1.
3. **A rejected owner is routed to `/na-cekanju`**, which shows the "Zahtjev nije odobren" variant. The text is correct, but the URL says "pending". This is cosmetic only.

## Suggested fixes

- Wrap the `searchParams` read in `/prijava` in `<Suspense>` (or set `export const instant = false`), and move the `Date.now()` read in the venue-access path behind `await connection()`/`io()` in a Suspense boundary, so the dev warnings go away.
- Add a localized, dark `src/app/not-found.tsx` (carried over from M1).

## Environment notes

- Boot: `npm run dev` was ready within seconds. The server (the PID I started) was stopped after validation.
- Registration was exercised 4 times (one success), which stays within the register throttle (20 per IP per hour). Wrong-password logins: 3 per run, well under the login throttle.
- No credentials appear in this report or in the evidence files.
