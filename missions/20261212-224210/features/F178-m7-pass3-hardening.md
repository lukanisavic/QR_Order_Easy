# F178: M7 scrutiny 3. prolaz — opcione popravke (FU-10..FU-12)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F168
**Tag:** [CLARIFIED-AUTO] (nasljeđuje clarification F063/F065/F069/F174–F177)

## Assertion IDs covered
- AS-144, AS-156, AS-150, AS-153, AS-068

## Scope
Vidi `milestones/M7-scrutiny.md` (3. prolaz), FU-10, FU-11, FU-12 — prenijeti tačno.

## Odluka orkestratora (AUTONOMNA)
- FU-10: worker postavlja `[auth] enable_signup = false` u `supabase/config.toml` (lokalno/CI) i provjerava da registracija vlasnika, zaposlenih i superadmin kreiranje lokala rade (svi idu preko admin API-ja). Isključivanje javnog sign-up-a na hostovanom projektu nije dostupno kroz Supabase MCP; orkestrator to rješava na kraju misije (Dashboard → Authentication → "Allow new users to sign up" off — jedina radnja korisnika, ili Management API ako postane dostupan). Ako je izvodljivo bez podešavanja Dashboard-a, worker dodaje i zaštitu u bazi (npr. trigger/hook koji odbija `@staff.qr-order-easy.invalid` osim za service_role) uz dokaz u rolled-back transakciji; inače BLOCKED dio samo za hostovani prekidač.
- Live test `anon.auth.signUp` sa staff domenom mora pasti tek nakon što je hostovani prekidač isključen; do tada test označiti kao uslovni (skip sa jasnim razlogom samo ako je signup uključen) i zapisati u handoff.

## Definition of done
- FU-11 i FU-12 urađeni sa testovima; FU-10 repo dio urađen, hostovani dio zapisan; puni suite + CI zeleni; bez zaostalih test podataka.

## Dopuna (M7 UX zapažanja, ne krše tvrdnje)
- Prosječno vrijeme posluživanja prikazuje se sa tačkom ("3.4 min"); za sr koristiti zarez ("3,4 min") preko Intl formatiranja po jeziku.
- Stubići grafikona statistike nemaju vidljive vrijednosti ni datume (samo aria-label); dodati vidljivu oznaku vrijednosti i ose/datume.

## Dopuna (M8 scrutiny FU-5, minor)
**FU-5 (minor, landing polish and test hardening; can fold into F178 or M9).** Have the AS-003 e2e switch to English and assert one string from every section (how-it-works, features, pricing, FAQ, contact, social, disclaimer). Make the AS-021 test render every exported icon, scan `src/app/(marketing)` and `locale-switcher.tsx`, match dynamic/require/subpath imports, and ban simple-icons/@iconify/@fortawesome/react-feather/@mui/icons-material. Make how-it-works steps visible without JS (noscript override or a JS-gated `initial`). Add `toBeVisible`/`toBeHidden` on the FAQ answer in e2e. Validate NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR as a positive number with locale formatting, falling back to "price on request". Check the € sign in the pricing e2e. Move the disclaimer earlier or give it a specific heading ("Ne zamjenjuje kasu"). Translate the root metadata description. Add the staff role to the AS-055 live negative test.

## Dopuna (M8 scrutiny 2. prolaz, minor FU-B..FU-D)
**FU-B (minor, AS-015 signal hygiene).**
- In `submitContact`, do not send the "contact email not delivered" Sentry event when `reason === "skipped_test_data"`. Add a `submitContact` unit test where `notify` returns `skipped_test_data` and `captureMessage` must not be called.
- Report a timeout as its own reason (`timeout`) instead of a generic exception.
- In the timeout test, assert Sentry, assert the call is still pending at 4999 ms, and restore real timers in `finally`.
- Assert the env-check `captureMessage`, and mock it explicitly so the test does not depend on run order.
- Type the `notify` return as `ContactEmailResult` instead of `unknown` plus a cast.

**FU-C (minor, AS-018/019/017 normalisation edge cases).**
- Strip a `(0)` trunk prefix before taking the digits. Require 8–15 digits and reject letters.
- Reject reserved Instagram paths (p, reel, reels, explore, accounts, stories, tv) and handles with a leading or trailing dot.
- Run the production social env check on the normalised values (an empty `instagramUrl` or `whatsappUrl` counts as missing), so a set but invalid value is reported.
- Fix the misleading comments in site.ts.

**FU-D (minor, CI spec guard for the contact form).** Add `"AS-013-AS-014-contact-submit.spec.ts": { min: 2, projects: DESKTOP_ONLY }` to REQUIRED_SPECS and raise the responsive spec `min` from 4 to 11. In the contact e2e, rethrow the original failure before a cleanup error (or combine both messages). Optionally, add an e2e for a second consecutive validation error keeping values. FU-B, FU-C and FU-D are small and can be folded into F178 (M9).

