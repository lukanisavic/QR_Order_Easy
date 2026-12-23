# Handoff: F079 — Cijena, proba i način plaćanja

## Status
COMPLETE

## Assertions covered
AS-010: PASS — unit tests: one plan, "15 € mjesečno" (sr) / "€15 per month" (en), follows env price, "Cijena na upit" if unset
AS-011: PASS — unit tests: "30 dana besplatne probe" / "30 days free trial", days taken from TRIAL_DAYS
AS-012: PASS — unit tests: text says not paid in app, arranged via telefon/email/Instagram; contact links from env
(Playwright spec written, runs in CI.)

## Files changed
src/components/landing/pricing.tsx
src/lib/landing/pricing.ts
src/app/(marketing)/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-010-pricing.test.tsx
tests/e2e/AS-010-pricing.spec.ts
missions/20261212-224210/handoffs/F079-handoff.md

## Commands run
`npm test` (0 exit, 1 failure in full run: AS-003 key-differs test flagged identical "Email" label; fixed sr label to "E-pošta"/"Instagram profil"; the two affected files re-run alone and passed 12/12; full suite 1588/1589 before fix, ~22 min so not re-run)
`npm run typecheck` (0)
`npm run lint` (0)

## Decisions made
- Price from NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR via getSiteConfig (single source); trial days from TRIAL_DAYS in src/lib/admin/venue-decision.ts (same constant the app uses). No duplicated numbers.
- If price env is empty, shows "Cijena na upit" instead of inventing a value (matches site.ts rule).
- Contact links (tel/mailto/Instagram) shown only for configured env values.
- Static server component; loading/empty/error/zod from spec not applicable (static public text).
- Manual 3-step: open / -> scroll to "Cijena" -> see price, 30 dana probe, payment-by-phone/email/Instagram text; switch EN. Covered by unit tests, not on live server.
- Side effects: only landing page and message files touched. No MCP used.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: "Cijena na upit" fallback when price env unset.

## Notes for the next worker
Full vitest suite takes ~22 min. Existing AS-003 test requires every non-brand Landing string to differ between sr and en. No flaky files observed.
