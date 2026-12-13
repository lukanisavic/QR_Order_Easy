# Handoff: F109 — Theme and locale fixes (FU-3, FU-6)

## Status
COMPLETE

## Assertions covered
AS-020: PASS — Playwright e2e checks computed body luminance < 0.1 and primary button hue 20-40 deg, saturation > 0.6 (desktop + pixel-7); unit tests for dark variant excluding .theme-guest and forced-dark Toaster.
AS-002: PASS — request config returns sr-Latn for no/invalid cookies ("", "../", "sr-Cyrl", "EN"), Latin month rendering test, switcher marks Serbian under sr-Latn, e2e checks html lang="sr-Latn".

## Files changed
src/app/globals.css
src/i18n/config.ts
src/i18n/request.ts
src/components/locale-switcher.tsx
src/components/ui/sonner.tsx
tests/unit/AS-002-i18n.test.tsx
tests/unit/AS-020.test.tsx
tests/e2e/AS-020.spec.ts
tests/e2e/smoke.spec.ts (removed placeholder)
playwright.config.ts
package.json
missions/20261212-224210/handoffs/F109-handoff.md

## Commands run
`npx playwright install chromium` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 57 passed, 2 skipped, coverage thresholds met
`npm run test:e2e` (0) — 6 passed
`npm run build` (0)

## Decisions made
- Cookie value and message key stay `sr`; request config returns locale `sr-Latn` (used by Intl and `<html lang>`). `fromIntlLocale` maps back in the switcher.
- Dark variant: `&:where(.dark, .dark *, .theme-dark, .theme-dark *):not(:where(.theme-guest, .theme-guest *))`.
- Sonner Toaster hard-coded to theme="dark" (removed next-themes dependency in that file); it is not mounted anywhere yet.
- Removed `--pass-with-no-tests` and the skipped e2e placeholder.
- e2e webServer remains `npm run dev` (reuses an existing server locally), timeout 120s.

## Out-of-scope work needed
- Root-layout test still mocks getLocale (tests/unit/AS-165-app.test.tsx); next-intl getLocale cannot run without the Next plugin in vitest. Its expected lang is "sr" there, real value is "sr-Latn".
- CI (F108) does not yet run Playwright e2e or install browsers.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: used `sr-Latn` as the returned locale rather than only for formatters, so both Intl and html lang are Latin.

## Notes for the next worker
Chromium is installed locally via playwright. Use toIntlLocale/fromIntlLocale from src/i18n/config.ts when formatting.
