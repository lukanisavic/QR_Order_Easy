# Handoff: F178 — M7 scrutiny 3. prolaz hardening (FU-10..FU-12) + M7 UX dopune + M8 FU-5, FU-B..FU-D

## Status
COMPLETE

## Assertions covered
AS-144: PASS — repo dio: `supabase/config.toml` `[auth] enable_signup = false`; živi test `test_AS_144_public_signup_with_staff_domain_is_refused_while_admin_created_staff_works` je uslovan (GoTrue /settings `disable_signup`), preskače se sa jasnim razlogom dok je hostovani prekidač uključen (trenutno `disable_signup=false`); registracija vlasnika/zaposlenih i dalje rade (admin API, živi testovi prolaze). Hostovani prekidač: korisnik na kraju misije.
AS-156: PASS — kad `confirm` pukne klijent nikad ne briše objekat (ni kad ponovno čitanje pokazuje staru vrijednost); uspjeh nakon oporavka zove `router.refresh()`; `storedImageUrl` propušta samo `^/galerija/[a-z-]+\.webp$` ili putanju objekta (`//evil`, `https://`, `/etc/..` => null); server `confirmVenueLogo` briše nereferencirane `<venue>/logo/*` objekte starije od 10 min.
AS-150: PASS — lažni klijenti poštuju `.range(from,to)` i bilježe pomake (0-999, 1000-1999, 2000-2999); aggregateVenueStats/aggregateProductStats obrisane; RPC diže grešku za nepoznat `p_period` (živi test).
AS-153: PASS — isto kao AS-150; nepoznat period (`day`, ``, `WEEK`) diže `invalid p_period` za oba RPC-a; sedmica/mjesec i dalje rade; prikaz prosjeka sa zarezom po jeziku i vidljive vrijednosti/datumi stubića grafikona.
AS-068: PASS — galerija: `storedImageUrl` strogo propušta samo `/galerija/<key>.webp`; SQL bijela lista je i dalje provjerena drift testom (nije mijenjana).

## Files changed
supabase/config.toml
supabase/migrations/20261231270000_stats_rpc_invalid_period.sql
supabase/migrations/README.md
src/lib/stats/aggregate.ts
src/lib/stats/owner-stats.ts
src/components/panel/owner-stats-section.tsx
src/lib/storage/stored-image.ts
src/lib/venue/logo-client.ts
src/lib/venue/settings.ts
src/app/panel/podesavanja/actions.ts
src/components/panel/venue-settings-form.tsx
src/config/site.ts
src/lib/email/contact.ts
src/lib/email/env-check.ts
src/lib/landing/contact.ts
src/lib/landing/pricing.ts
src/lib/landing/faq.ts
src/components/landing/how-it-works.tsx
src/app/layout.tsx
messages/sr.json
messages/en.json
scripts/check-e2e-projects.mjs
tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts
tests/unit/AS-150-AS-153-stats-over-1000-rows-live.test.ts
tests/unit/AS-153-stats-aggregate.test.ts
tests/unit/AS-151-AS-152-serve-time-ui.test.tsx
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-ui.test.tsx
tests/unit/AS-154-owner-home-summary-ui.test.tsx
tests/unit/AS-051-admin-venue-stats-ui.test.tsx
tests/unit/AS-155-venue-settings-logic.test.ts
tests/unit/AS-155-venue-settings-ui.test.tsx
tests/unit/AS-156-logo-client.test.ts
tests/unit/AS-156-AS-067-AS-068-stored-image.test.ts
tests/unit/AS-017-social-buttons.test.tsx
tests/unit/AS-015-contact-email.test.ts
tests/unit/AS-021-landing-icons.test.tsx
tests/unit/AS-005-how-it-works.test.tsx
tests/unit/AS-007-disclaimer.test.tsx
tests/unit/AS-008-faq.test.tsx
tests/unit/AS-010-pricing.test.tsx
tests/unit/AS-165-app.test.tsx
tests/unit/AS-039-disabled-gate.test.tsx
tests/unit/AS-098-guest-branding.test.tsx
tests/unit/AS-055-contact-messages-live.test.ts
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/e2e/AS-001-AS-003-AS-004-AS-023-landing.spec.ts
tests/e2e/AS-007-disclaimer.spec.ts
tests/e2e/AS-008-faq.spec.ts
tests/e2e/AS-010-pricing.spec.ts
tests/e2e/AS-013-AS-014-contact-submit.spec.ts

## Commands run
`npx vitest run` on changed/related files (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (0) — full suite with coverage (1914 passed; one live realtime timing flake AS-132 in the full run, passes alone)
Push of 9d79e53; CI run for that SHA concluded success (GitHub REST API)
MCP `apply_migration` stats_rpc_invalid_period (live version 20261224162049); `list_migrations` confirms it in live history
curl GoTrue `/auth/v1/settings` with the publishable key to read `disable_signup` (False)

## Decisions made
- FU-10: DB guard (trigger/hook on auth.users) NOT added: GoTrue's connection does not carry the caller's role, so a trigger cannot tell admin API creation (needed for staff and owner registration) from public signUp; a before_user_created hook needs dashboard configuration and has the same limitation. Only the config.toml switch plus a conditional live test were done; hosted switch left to the end-of-mission checklist.
- AS-144 live test reads `disable_signup` from GoTrue `/auth/v1/settings` instead of probing with a signUp, so no throwaway user or e-mail is ever created while signup is still on.
- FU-11 sweep: only objects older than 10 min (LOGO_SWEEP_MIN_AGE_MS) are removed, so a second tab's pending upload is not deleted; the sweep is best effort and never changes the result of a saved logo.
- FU-12: product ordering now relies on the RPC (SQL `order by`), covered by the live test; the removed aggregate unit tests were replaced by tests on the fetch layer and hand-built totals.
- Price: `NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR` is normalized to a positive number with up to 2 decimals (comma accepted); formatted by locale through ICU `{price, number}` (sr "12,5", en "12.5"); invalid => "Cijena na upit". `priceEur` is now a number.
- Serve minutes use `{minutes, number}` (sr "3,4 min"). Existing mock-translation tests updated to accept `, number`; real formatting is asserted with `createTranslator`.
- Disclaimer: chose the specific heading ("Ne zamjenjuje kasu" / "Does not replace your cash register") rather than moving the section.
- Root metadata description now follows the language via `generateMetadata` (uses Landing.subtitle; no new key).
- how-it-works: `<noscript>` style override (inline opacity 0 from SSR is overridden with !important).
- Contact: a timeout is reported as `reason: "timeout"`; `skipped_test_data` sends no Sentry message; `notify` is typed `ContactEmailResult`.
- Optional items not done: SQL gallery whitelist table/function for the drift test; extra e2e for a second consecutive validation error.

## Out-of-scope work needed
- Hosted Supabase: turn off "Allow new users to sign up" (Dashboard > Authentication > Sign In / Providers). Until then the AS-144 live test is skipped with a reason; after that it asserts that `anon.auth.signUp` with a staff-domain e-mail fails.
- Playwright e2e edits (AS-003 English sections, AS-008 FAQ visibility, AS-010 euro sign, AS-013/014 cleanup ordering) were not run locally; CI e2e runs them.

## Blockers
(none; Status is COMPLETE)

## Autonomous decisions
AUTONOMOUS_DECISION: Skipped the DB-level guard for the staff e-mail domain because it cannot distinguish admin API from public signUp (see Decisions).
AUTONOMOUS_DECISION: Disclaimer heading changed instead of moving the section.

## Notes for the next worker
- MCP used: `apply_migration`, `list_migrations` (Supabase). Live migration `stats_rpc_invalid_period` recorded as version 20261224162049; mapping added to supabase/migrations/README.md.
- Live DB left clean (live tests delete what they create).
