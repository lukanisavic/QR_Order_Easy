# Handoff: F085 — Landing na mobilnom i završno poliranje

## Status
COMPLETE

## Assertions covered
AS-022: PASS — Playwright at 360/375/390/1280 px, sr and en: no horizontal scroll, nothing overflows right, tap targets >= 44 px, text >= 14 px
AS-020: PASS — dark body background and orange primary CTA at 375 px (plus existing AS-020.spec.ts, still green)

## Files changed
src/components/landing/landing-header.tsx
src/components/landing/pricing.tsx
src/components/landing/social-buttons.tsx
src/components/landing/faq.tsx
src/components/landing/contact-form.tsx
src/components/locale-switcher.tsx
tests/e2e/AS-022-AS-020-landing-responsive.spec.ts
missions/20261212-224210/handoffs/F085-evidence/landing-{360,375,390,1280}.png
missions/20261212-224210/handoffs/F085-handoff.md

## Commands run
`npx playwright test AS-022-AS-020 --project=desktop-chromium` (0) 11 passed
`npx playwright test AS-001 AS-020.spec AS-024 AS-029 AS-006 AS-010 AS-017 AS-007 --project=desktop-chromium` (0) 13 passed (incl. AS-003 sr/en switch)
`npx tsc --noEmit` (0)
`npx eslint src/components tests/e2e/AS-022-...spec.ts` (0)
`npm test` (0) 237 files, 1692 tests passed; coverage statements 95.1%, branches 92.37%, functions 93.2%, lines 95.8%

## Decisions made
- Initial run found: header nav, language buttons, pricing contact links, FAQ summaries, contact inputs/submit, social buttons all below 44 px (28/17/24/32/42 px). Raised all to 44 px (h-11 / min-h-11) at every width, not only mobile.
- Header links switched from buttonVariants size sm (0.8rem text, no tailwind-merge) to default size so text is 14 px.
- No horizontal overflow was found at any width; no layout change needed there.
- Reduced motion: How it works already shows all steps at opacity 1 with reduced motion; test added.
- Spec runs on desktop-chromium only with setViewport; file name has no "guest", so pixel-7 does not run it and REQUIRED_SPECS / check-e2e-projects were not changed.
- Screenshots are fullPage; the small "Issue" badge in them is the Next dev overlay.
- No MCP used, no DB changes.

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: did not add a pixel-7 landing spec (would require REQUIRED_SPECS change); viewport emulation covers 360/375/390.

## Notes for the next worker
Manual check (3 steps on local dev server): open / at 375 px; scroll through all sections, confirm no sideways scroll; tap Prijava, language buttons, FAQ and form fields easily (44 px). Locale cookie is NEXT_LOCALE.
