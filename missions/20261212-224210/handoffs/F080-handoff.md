# Handoff: F080 — Česta pitanja

## Status
COMPLETE

## Assertions covered
AS-008: PASS — unit tests: FAQ has receipt/register question; answer says venue still issues receipt as before (sr and en)
AS-009: PASS — unit tests: question closed by default, opens on click, closes on second click, others unaffected (Playwright spec written, runs in CI)

## Files changed
src/components/landing/faq.tsx
src/lib/landing/faq.ts
src/app/(marketing)/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-008-faq.test.tsx
tests/e2e/AS-008-faq.spec.ts
missions/20261212-224210/handoffs/F080-handoff.md

## Commands run
`npm test` (= vitest run --coverage, 0; coverage statements 95.41%, lines 96.18%)
`npx vitest run` AS-008 + AS-010 + AS-001/003 landing tests (0, 19 tests pass)
`npm run typecheck` (0)
`npm run lint` (0)

## Decisions made
- Used native details/summary (static server component, no JS, no new dependency) instead of shadcn accordion, which is not installed; click toggles open/closed.
- Trial days (TRIAL_DAYS) and price (site config) reused via buildPricing from F079; if price unset, a priceOnRequest question without a number is shown.
- No data-retention number mentioned in FAQ to avoid mismatch with the app.
- Loading/empty/error/zod from spec not applicable (static public text). No MCP used.
- Manual 3-step: open / -> scroll to "Česta pitanja" -> click "Šta je s računima i kasom?" opens it, click again closes; switch EN. Covered by unit tests, not on live server.
- Side effects: only landing page and message files touched.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: details/summary instead of shadcn accordion (not installed; avoids new dependency).

## Notes for the next worker
Full suite ~25 min. AS-003 test requires sr/en strings to differ. No flaky files observed.
