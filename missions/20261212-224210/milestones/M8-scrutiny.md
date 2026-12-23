# M8 Scrutiny — Landing stranica (1. prolaz)

- Date: 2026-12-23
- HEAD reviewed: 7ecc13f (main)
- Features: F074, F075, F076, F077, F078, F079, F080, F081, F180, F082, F083, F084, F085, F105, F179
- Method: 13 parallel read-only reviewers (F081+F180+F105 reviewed together as one contact-form feature set), each given only the assertion text and the touched files, no handoffs. Key findings re-checked by the validator. Lint, typecheck and the full vitest suite were run once each.

## Verdict: FAIL (2 of 26 assertions FAIL, 0 blockers)

Neither FAIL is a "behaviour is broken today" blocker. Both fail the rule that the tests for an assertion must break if the behaviour breaks. For AS-015 and AS-017 the only evidence is mirror tests, or e2e checks that pass when the feature is missing entirely.

## Assertions

| ID | Result | Severity | Reason |
|---|---|---|---|
| AS-001 | PASS | — | e2e checks the h1 "QR Order Easy" and `toBeInViewport` on the register CTA. |
| AS-002 | PASS | minor | Locale comes only from the NEXT_LOCALE cookie, so Accept-Language cannot override it, and the e2e checks `lang` with no cookie. The unit "accept_language" test never sends the header and only checks the brand title, which is the same in both languages. |
| AS-003 | PASS | minor | sr/en key sets are identical, every key differs, and no landing component hard-codes text. The e2e after the switch checks only 2 strings (hero CTA and Log in). A future hard-coded string in FAQ, pricing or contact would get past both tests. |
| AS-004 | PASS | minor | e2e reloads and checks `lang="en"` plus the English CTA. The unit test only compares cookie constants, which mirrors the implementation. |
| AS-005 | PASS | minor | The 4 steps render in order in an `<ol>`. e2e checks idle→playing on scroll, computed opacity, and reduced motion. Server HTML ships the steps at opacity 0, so a visitor without JS sees nothing. The idle check depends on the hero height. |
| AS-006 | PASS | minor | Unit test renders real sr.json and checks all 5 headings in order. e2e checks the 5 items. English wording is checked for 1 of 5 items only. |
| AS-007 | PASS | minor | All three claims are in a visible bordered `<section>` in sr and en, and repeated in the FAQ. It is the last section on the page under a generic heading ("Napomena"). The e2e does not check "ubrzava naručivanje" or the en locale. |
| AS-008 | PASS | — | Receipts/till FAQ item is in both languages ("i dalje izdaje račun kao i do sada"). Wording is checked in unit and e2e. |
| AS-009 | PASS | minor | Native details/summary with no handlers. jsdom 31 really toggles on click, and the unit and e2e tests click twice. e2e checks the `open` attribute, not whether the answer is visible. |
| AS-010 | PASS | minor | One plan, "{price} € mjesečno" / "€{price} per month". The env value is never validated: "abc", "0" or "15,00" would render as-is, and an empty value gives "Cijena na upit". Unit tests stub "15" and assert "15 €". e2e checks visibility only, not the € sign. |
| AS-011 | PASS | — | `TRIAL_DAYS = 30` is the same constant used for approval and venue creation (src/lib/admin/venue-decision.ts:3), and the tests assert the literal 30. |
| AS-012 | PASS | minor | The sentence naming phone, email and Instagram is fixed i18n text that always renders. With no contacts configured, no actual number, address or handle is shown. |
| AS-013 | PASS | major | Valid input is stored and the success `role=status` replaces the form. All tests mock `useActionState` or the action, so no test drives a real submit to the confirmation. React 19 `<form action>` resets uncontrolled inputs after every action, including a validation error (see AS-014). |
| AS-014 | PASS | major | Server-side zod rejects each empty field (`noValidate`, so no client check), and the error is linked to the field via `aria-describedby`. Fragile: the inputs are uncontrolled with no `defaultValue` from state (src/components/landing/contact-form.tsx:39-48, 58-67), so a validation error clears what the user typed. Only the first invalid field gets an error. No test can see the reset because `useActionState` is mocked. |
| AS-015 | FAIL | major | No evidence a message ever arrives. `tests/unit/AS-015-contact-email.test.ts` injects a fake `emails.send` and asserts args equal to the env values it set itself (mirror). With no injected client the code refuses to build Resend under VITEST. Missing CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL or RESEND_API_KEY returns `{ok:false, reason:"not_configured"}` with no log or Sentry (src/lib/email/contact.ts:24), and `submitContact` discards the result (src/lib/landing/contact.ts:77), so a production misconfiguration drops every email silently. The sender is on resend.dev, which only delivers to the Resend account owner's address. No real send has been done. |
| AS-016 | PASS | minor | Insert runs first through the service_role client, and email failures are caught (contact.ts:70-81). The live test proves the row is stored and superadmin-readable, and anon/owner cannot read it. The "email fails" case is proven only with a fake DB plus a throwing notify. The live test never forces an email failure (it returns `not_configured` under VITEST). |
| AS-017 | FAIL | major | e2e wraps every check in `if (count() > 0)` (tests/e2e/AS-017-social-buttons.spec.ts:7,11,13), so it passes with zero buttons. The unit Instagram test stubs a URL and asserts the same string (mirror). The href is the raw env value: `@handle` or `handle` becomes a relative link to our own site. If env is missing (e.g. on Vercel), the whole section returns `null` with no signal. |
| AS-018 | PASS | major | Unit tests check real normalisation `+387 61 123 456` → `https://wa.me/38761123456`. Fragile: a `00387…` or local `061…` value gives a wrong wa.me link with no warning, and the e2e is vacuous as for AS-017. |
| AS-019 | PASS | major | `viber://chat?number=%2B<digits>`, with the + correctly encoded and normalisation unit-tested. The same `00`/local-number problem and vacuous e2e as AS-018. No fallback on desktops without Viber. |
| AS-020 | PASS | — | Dark theme is forced (`theme-dark` on body, `:root` dark, `color-scheme: dark`, no `prefers-color-scheme`). e2e reads computed body luminance < 0.1 and CTA hue 20-40 / saturation > 0.6. CI e2e runs these specs (F179). |
| AS-021 | PASS | minor | All 10 icons are hand-written inline SVG, and the social icons are stroke outlines, not simple-icons brand marks. The test renders only the 7 `LANDING_ICONS`, not the 3 social icons. The library scan covers only src/components/landing with static `from` imports, so `src/app/(marketing)` and `locale-switcher.tsx` are not scanned. Error toasts on the landing page would show lucide icons (global Sonner). |
| AS-022 | PASS | minor | e2e measures documentElement and body overflow plus the right edge of every element at 360/375/390/1280, in sr and en, with the FAQ expanded. There is no `overflow-x:hidden` masking. Not measured mid-animation or with form errors shown. |
| AS-023 | PASS | — | The navigation landmark has Prijava→/prijava and Registracija→/registracija, checked by role in unit and e2e. |
| AS-055 | PASS | minor | Triple server-side guard plus a superadmin check in the action, and the id is zod-validated as a uuid. RLS limits select/update(read_at)/delete to `private.is_superadmin()`, and `role` cannot be self-edited. Page param is clamped. Errors show a `role=alert` message. The live test proves anon/owner get 0 rows. Staff role is not covered by the live test. |
| AS-189 | PASS | — | The four labelled fields exist in sr and en, in the checked order. venueName is required by zod (2-100) and persisted (live test) and appears in the email. The DB column is nullable only for legacy rows. |

Count: 24 PASS (4 of them major-fragile: AS-013, AS-014, AS-018, AS-019), 2 FAIL (AS-015, AS-017; both major), 0 INCONCLUSIVE.

## Feature-level notes
- **F179 (CI)**: The cache key comes from the package-lock version and the path `~/.cache/ms-playwright` is correct. `install-deps` runs on a cache hit, and nothing swallows a failure. **Defect (major):** each install step has `timeout-minutes: 10` while `nick-fields/retry` has `timeout_minutes: 10, max_attempts: 2` (.github/workflows/ci.yml:58/61, 66/69, 114/117, 122/125). GitHub kills the step before attempt 2 can start, so the retry never retries a hang. The landing specs are not in `REQUIRED_SPECS` (scripts/check-e2e-projects.mjs:10-30), but a skip or failure is still caught. The validator could not confirm CI run IDs because `gh` is not installed locally.
- **F180**: The DELETE grant goes only to service_role, which bypasses RLS anyway, so it opens nothing new. Cleanup is scoped to `test-…@example.invalid` plus the `test-f081 ` name prefix. `report-stale-test-data.mjs` shows 0 leftover contact messages.
- **Contact throttle (F081)**: IP comes from the first `x-forwarded-for` value (only safe behind Vercel). Requests without the header share one "unknown" bucket. A third party can lock a victim's contact value for 1 h. The attempt is recorded before the insert, so failed inserts still count. The honeypot field `website` could be autofilled, and the user would then see a fake success. All minor.

## Out-of-scope regression seen in the suite
- `tests/unit/AS-141-retention-live.test.ts` (M7, F068) failed in `beforeAll`: `admin.from("tables").insert(...).single().data!.id` was null (line 68), and the insert error is never read. This is the same pattern as earlier recorded flaky live fixtures. It is not caused by M8 code. A read-only check (`node scripts/report-stale-test-data.mjs 0`) shows no test venues or users created after 11:33 today, so this run's afterAll cleanup worked. The 11 old users and venues listed there are pre-existing leftovers already tracked in F124.

## Recommended follow-up features

**FU-1 (major, AS-015): contact email delivery signal and proof.** In `submitContact`, read the `sendContactEmail` result. Report `not_configured` and `send_failed` to Sentry as a tagged event with no personal data, so a misconfigured production environment is visible. Add a startup/build-time server env check that warns when CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL or RESEND_API_KEY is missing in production. Add a timeout (around 5 s, AbortSignal or Promise.race) around the Resend call, so a hang cannot turn a stored message into an error response that makes the visitor resend. Document in tech-decisions/README that the resend.dev sender only delivers to the Resend account owner, or verify a domain. Done when: a unit test asserts Sentry is called on `not_configured`, and one real send is performed against the configured inbox, with delivery recorded as evidence (M8 UX or M9 deploy check).

**FU-2 (major, AS-017/018/019): social links hardening and non-vacuous e2e.** Normalise the Instagram value: accept `@handle`, `handle` or a full URL and always produce `https://instagram.com/<handle>`, rejecting anything else. In `phoneDigits`, strip a leading `00` and reject (or log and hide) numbers not in international form (`+` or `00`). Replace the `if (count() > 0)` guards in tests/e2e/AS-017-social-buttons.spec.ts with hard assertions that each button is visible, has the exact expected href, and has `target=_blank` with `rel` noopener, with the env set for the e2e server in CI. Add unit cases for `@handle`, `00387…` and a local `061…`. Add the three NEXT_PUBLIC_* social env vars to the production env check from FU-1.

**FU-3 (major, AS-013/014): contact form keeps user input on error and has a real-submit e2e.** Return the submitted values from `submitContactAction` on validation or throttle errors and use them as `defaultValue` (or controlled inputs), so React 19's automatic form reset does not wipe the form. Optionally return all field errors at once instead of only the first. Add a Playwright e2e that (a) submits with one empty required field and checks the error next to that field while the other fields keep their values, and (b) submits a valid test message and checks the confirmation, then deletes the row through the existing test-data rules. This replaces the mocked `useActionState` evidence.

**FU-4 (major, CI / F179): make the Playwright install retry effective.** Set step `timeout-minutes` above `max_attempts × timeout_minutes` (e.g. 22), or lower the per-attempt timeout to about 5, in both verify and e2e jobs. Add the landing specs (AS-001/003/004/023, AS-005, AS-006, AS-007, AS-008, AS-010, AS-017, AS-020, AS-022) to `REQUIRED_SPECS` in scripts/check-e2e-projects.mjs, so a deleted or renamed spec fails CI.

**FU-5 (minor, landing polish and test hardening; can fold into F178 or M9).** Have the AS-003 e2e switch to English and assert one string from every section (how-it-works, features, pricing, FAQ, contact, social, disclaimer). Make the AS-021 test render every exported icon, scan `src/app/(marketing)` and `locale-switcher.tsx`, match dynamic/require/subpath imports, and ban simple-icons/@iconify/@fortawesome/react-feather/@mui/icons-material. Make how-it-works steps visible without JS (noscript override or a JS-gated `initial`). Add `toBeVisible`/`toBeHidden` on the FAQ answer in e2e. Validate NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR as a positive number with locale formatting, falling back to "price on request". Check the € sign in the pricing e2e. Move the disclaimer earlier or give it a specific heading ("Ne zamjenjuje kasu"). Translate the root metadata description. Add the staff role to the AS-055 live negative test.

**FU-6 (minor, out of M8 scope): AS-141 live fixture.** In tests/unit/AS-141-retention-live.test.ts `beforeAll`, check `error` on the `tables` inserts (and wrap them in the existing `retryNet`), so a transient failure is retried or reported with a cause instead of `Cannot read properties of null`. Track this with the other flaky live fixtures in F124.

## Test data
The validator created no test data. The vitest run's live tests create and clean up their own fixtures. A read-only stale-data report after the run shows nothing newer than 11:33 UTC today and 0 test contact messages.

---

## Raw output: `npm run lint`
```

> qr-order-easy@0.1.0 lint
> eslint .

EXIT 0
```

## Raw output: `npm run typecheck`
```

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

EXIT 0
```

## Raw output: `npm test` (vitest run --coverage, single run)
```

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8

 ❯ tests/unit/AS-141-retention-live.test.ts (4 tests | 4 skipped) 21371ms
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

⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/unit/AS-141-retention-live.test.ts > F068 brisanje starih porudžbina (živa baza)
TypeError: Cannot read properties of null (reading 'id')
 ❯ tests/unit/AS-141-retention-live.test.ts:68:119
     66|     expect((await ownerA.auth.signInWithPassword({ email, password }))…
     67|     tblA = (await admin.from("tables").insert({ venue_id: A, number: 1…
     68|     tblB = (await admin.from("tables").insert({ venue_id: B, number: 1…
       |                                                                                                                       ^
     69|   }, 60_000);
     70|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 236 passed (237)
      Tests  1688 passed | 4 skipped (1692)
   Start at  15:09:45
   Duration  716.97s (tests 62%, environment 23%, setup 7%, import 7%, worker 1%)

    Isolate  237 workers spawned · ~774ms startup each (spawn + environment, per file)
             at least ~182.74s faster with isolate: false — reuses workers across files instead of one per file

EXIT 1
```
