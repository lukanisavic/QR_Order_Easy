# M8 — UX validation report (Landing page)

_Date: 2026-12-23. Validator: UX subagent. Target: local `next dev -p 3118` against the real Supabase project, commit 7c1290c. The server was started with `RESEND_API_KEY=`, `CONTACT_TO_EMAIL=` and `CONTACT_FROM_EMAIL=` set to empty, and every contact sender was `test-ux-m8-…@example.invalid` (the app skips sending for these). No email was sent._
_Tooling: headless Chromium via Playwright scripts. Desktop was 1280x800 (plus 1280x400 for the animation recheck). Mobile was 360, 375 and 390 px wide with isMobile and touch, in both sr and en. Requests to anything except localhost were captured and blocked, so the social buttons never reached instagram.com or wa.me._
_Evidence: `missions/20261212-224210/milestones/M8-ux-evidence/`. Raw data: `results.json` (main run), `results-recheck.json` (animation below the fold and form fields), `run-main.log`, `run-recheck.log`, `dev-server.log`, `cleanup.json`. Scripts: `scripts/m8.cjs`, `scripts/recheck.cjs`, `scripts/cleanup.cjs`. The platform phone and email are redacted in the JSON and logs. They still show in the pricing screenshot because the public page displays them._

**Result: 0 FAIL. 25 behavioural assertions: 24 PASS and 1 INCONCLUSIVE (AS-015, real email delivery, which this run was told not to trigger).**

| AS | Result | Evidence | Reproduction steps |
|---|---|---|---|
| AS-001 | PASS | `AS-001-AS-002-AS-023-hero-sr-desktop.png`, `AS-001-mobile-{360,375,390}-{sr,en}-first-screen.png` | Open `/` with no cookie. At 1280x800 the h1 reads "QR Order Easy" and the "Registruj svoj lokal" button (href `/registracija`) sits at y=349–393, inside the first 800 px. At 360/375/390 px the CTA is in the first screen in both languages. |
| AS-002 | PASS | `AS-001-AS-002-AS-023-hero-sr-desktop.png`, `results.json` | Use a fresh context with no `NEXT_LOCALE` cookie. `<html lang="sr-Latn">`, and the Serbian headings (Kako funkcioniše, Šta dobijate, Cijena, Česta pitanja, Kontakt, Prijava) are shown. |
| AS-003 | PASS | `AS-003-landing-en-desktop-full.png`, `AS-003-AS-014-contact-error-en.png` | Click "English" in the language group in the header. `<html lang="en">`. All 9 English headings and CTAs are present. **No** Serbian string from `messages/sr.json` Landing is left visible, and no text node has a Serbian diacritic. Contact validation errors also show in English ("Enter your name (2 to 100 characters)."). Clicking "Srpski" switches back (lang sr-Latn). |
| AS-004 | PASS | `AS-004-after-reload-en.png` | After switching to English, reload. The page stays in English (`lang="en"`, "How it works", no "Kako funkcioniše"). Cookie `NEXT_LOCALE=en` is set, with an expiry about 1 year out. |
| AS-005 | PASS | `AS-005-desktop-1280x400-frame-{1,4,8}.png`, `AS-005-desktop-1280x400-final.png`, `AS-005-how-it-works-mid-animation.png`, `AS-005-mobile-390-final.png`, `AS-005-reduced-motion-390-final.png`, `results-recheck.json` | At 1280x400 the steps start below the fold: `data-state=idle` and all four cards at opacity 0. Scrolling the section into view starts the animation. The cards fade and slide in one after another, about 0.7 s apart: frame opacities 0.50/0/0/0 at 190 ms, 1/0.62/0/0 at 933 ms, 1/1/0.58/0 at 1.6 s, and all 1 at about 2.6 s. The order is Skeniraj QR → Izaberi → Poruči → Osoblje dobija porudžbinu, with → arrows between cards on desktop. With reduced motion all cards appear at once. See note 1. |
| AS-006 | PASS | `AS-006-features-sr.png` | The "Šta dobijate" section lists Digitalni meni, QR kodovi po stolu, Porudžbine uživo, Statistika and Nalozi za zaposlene. |
| AS-007 | PASS | `AS-007-disclaimer-sr.png` | The "Napomena" section is visible: "Aplikacija ne izdaje račune i ne zamjenjuje kasu. Ona samo ubrzava naručivanje: …". |
| AS-008 | PASS | `AS-008-AS-009-faq-receipt-open.png` | FAQ "Šta je s računima i kasom?" answers "Vaš lokal i dalje izdaje račun kao i do sada. …". |
| AS-009 | PASS | `AS-009-faq-closed.png`, `AS-008-AS-009-faq-receipt-open.png`, `AS-009-faq-closed-again.png` | Before the click: `details.open=false` and the answer is hidden. Click the question: it opens and the answer is visible. Click again: it closes and the answer is hidden. |
| AS-010 | PASS | `AS-010-AS-011-AS-012-pricing-sr.png` | The pricing section has exactly one plan: "15 € mjesečno". |
| AS-011 | PASS | same | "30 dana besplatne probe". |
| AS-012 | PASS | same | "Pretplata se ne plaća u aplikaciji. Plaćanje se dogovara direktno s nama, preko telefona, emaila ili Instagrama." It also shows working `tel:`, `mailto:` and Instagram links. |
| AS-013 | PASS | `AS-013-success-sr-desktop.png`, `AS-013-success-mobile-390.png` | Fill Ime, Naziv lokala, Email (test-ux-m8-…@example.invalid) and Poruka, then click "Pošalji poruku". The form is replaced by "Hvala! Vaša poruka je poslata, javićemo vam se uskoro." Exactly one `contact_messages` row is created. Repeated at 390 px with tap: same success, 1 row. |
| AS-014 | PASS | `AS-014-empty-submit-error-name.png`, `AS-014-missing-{venueName,contact,message}-values-kept.png`, `AS-014-invalid-contact-values-kept.png`, `AS-014-mobile-390-empty-error.png`, `AS-003-AS-014-contact-error-en.png` | An empty submit shows "Unesite ime (2 do 100 znakova)." under Ime, with `aria-invalid=true`. Leaving out only Naziv lokala, only Email/telefon or only Poruka shows a single error under that field, and **all other typed values are kept**. Contact "abc" gives "Unesite ispravan email ili broj telefona." with the values kept. The `contact_messages` count did not change during these attempts. |
| AS-015 | INCONCLUSIVE | n/a (deliberately not triggered) | The run was told not to send any real email: the email env vars were empty and senders were test addresses. Code path: `sendContactEmail` returns `not_configured` / `skipped_test_data`. The earlier real delivery proof is documented in tech-decisions.md (F181, Resend id 01a2a34b-…, 2026-12-23). Delivery to the inbox can only be confirmed by someone reading that inbox. |
| AS-016 | PASS | `AS-055-AS-016-admin-messages.png`, `AS-055-AS-016-test-message-card.png` | Email sending was unconfigured on this server, so delivery was a guaranteed failure. Both submitted messages were still saved, and the superadmin sees both (name, venue, email, message, "Novo"). |
| AS-017 | PASS | `AS-017-AS-018-AS-019-social-buttons.png`, `results.json` | The Instagram button has `href=https://instagram.com/<platform handle>` (matches `NEXT_PUBLIC_INSTAGRAM_URL`) and `target=_blank`. Clicking it opened a new tab that requested exactly that URL (blocked before it left the machine). |
| AS-018 | PASS | same | The WhatsApp button has `href=https://wa.me/<digits of NEXT_PUBLIC_CONTACT_PHONE>`. Clicking it opened a new tab that requested that wa.me URL. |
| AS-019 | PASS | same | The Viber button has `href=viber://chat?number=%2B<platform phone digits>`, the standard Viber chat link with the platform number. See note 2. |
| AS-020 | PASS | `landing-sr-desktop-full.png`, `results.json` (AS-020) | Body background is rgb(11,11,15), near-black, and text is rgb(245,245,244). The brand name, primary CTA and active language button use rgb(249,115,22) (orange-500). This holds on every page screenshot, including the en and mobile ones. |
| AS-021 | PASS | `AS-021-hero-icons.png`, `results.json` | 19 inline `<svg>` on the landing page. None has a `lucide*` class. Each carries a `data-landing-icon` attribute from `src/components/landing/icons` (custom 24x24 stroke drawings). |
| AS-022 | PASS | `AS-022-mobile-{360,375,390}-{sr,en}-full.png` | At 360, 375 and 390 px in sr and en, with the FAQ item open, `scrollWidth == clientWidth` (360/375/390). Trying to scroll right leaves scrollX at 0. No element sticks out past the viewport. All header links, buttons, social buttons and FAQ summaries are at least 44 px tall. |
| AS-023 | PASS | `AS-001-AS-002-AS-023-hero-sr-desktop.png` | The header navigation has "Prijava" (`/prijava`) and "Registracija" (`/registracija`). |
| AS-055 | PASS | `AS-055-AS-016-admin-messages.png`, `AS-055-AS-016-test-message-card.png` | Created a temporary superadmin `test-ux-m8-superadmin-…@example.invalid`. Log in at /prijava, which lands on /admin. Open /admin/poruke ("Poruke" in the nav): "Kontakt poruke / Primljene poruke (2)" lists both test messages, newest first, with name, venue, contact, message, timestamp, "Novo", "Označi pročitano" and "Obriši". An anonymous visitor to /admin/poruke is redirected away. |
| AS-189 | PASS | `AS-189-contact-fields-sr.png`, `results-recheck.json` | The visible form fields are Ime (`name`), Naziv lokala (`venueName`), Email ili telefon (`contact`) and Poruka (`message`, textarea). The only other inputs are Next.js server-action hidden inputs and the off-screen, `aria-hidden` honeypot `website`. |

## Notes

1. The first AS-005 check in `results.json` is marked FAIL. That was a script mistake, not an app fault: at 1280x800 the section already overlaps the first screen, so the animation starts on load, and the "before" snapshot caught it mid-stagger (1 / 0.36 / 0 / 0). That snapshot in fact shows the animation running. The recheck at 1280x400, where the section starts off-screen, recorded the idle → playing sequence frame by frame (`results-recheck.json`). The AS-189 entry in `results.json` is also marked FAIL by a script mistake: it counted Next.js hidden `$ACTION_*` inputs. The recheck lists only visible fields.
2. Headless Chromium cannot hand `viber://` off to an installed Viber app, so no tab opened when the button was clicked. The href is exactly the documented deep link with the platform number, and launching the app is up to the OS. If the orchestrator wants proof that the app opens, it needs a manual check on a phone with Viber.
3. Minor copy observation, not a failure: the pricing Instagram link reads "Instagram profil: Instagram". Telefon and E-pošta show the real value after the colon, but the Instagram link repeats the word instead of showing the handle.
4. The dev server log has no Resend calls and no server errors. The only server-action errors are the expected validation results.

## Test data

Everything created used the `test-ux-m8` prefix and was deleted afterwards (`cleanup.json`):
- contact_messages: 2 created, 2 deleted
- contact throttle rows (`private.auth_attempts`, scope `contact`): 2 created, 2 deleted. Login rows: 0 (cleared automatically when the login succeeded).
- auth users: 1 (temporary superadmin) created, 1 deleted. profiles: 1 created, 1 deleted.
- venues: 0 created.
- Check afterwards: 0 contact messages, 0 profiles, 0 venues, 0 throttle rows and 0 auth users matching `test-ux-m8` remain.

## Suggested fixes

- (Optional, copy) Show the Instagram handle in the pricing contact link instead of the repeated word "Instagram".
