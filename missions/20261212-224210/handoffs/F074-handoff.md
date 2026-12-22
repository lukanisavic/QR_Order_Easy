# Handoff: F074 — Landing: raspored, navigacija, jezik

## Status
COMPLETE

## Assertions covered
AS-001: PASS — unit + Playwright: h1 "QR Order Easy" and register CTA link in first viewport
AS-002: PASS — unit (default sr, cookie fallbacks) + Playwright html lang sr-Latn
AS-003: PASS — unit (en render, key parity) + Playwright click "English"
AS-004: PASS — Playwright reload keeps en (cookie NEXT_LOCALE, 1 year); unit checks cookie config
AS-023: PASS — nav has Prijava (/prijava) and Registracija (/registracija)
AS-020: PASS — existing unit/e2e (dark bg, orange primary) updated to the new CTA and passing

## Files changed
src/app/(marketing)/page.tsx (moved from src/app/page.tsx)
src/components/landing/landing-header.tsx
src/components/landing/landing-hero.tsx
src/lib/landing/nav.ts
messages/sr.json
messages/en.json
tests/helpers/resolve-async.tsx
tests/unit/AS-001-AS-003-AS-004-AS-023-landing.test.tsx
tests/unit/AS-002-i18n.test.tsx
tests/unit/AS-165-app.test.tsx
tests/e2e/AS-001-AS-003-AS-004-AS-023-landing.spec.ts
tests/e2e/AS-020.spec.ts
missions/20261212-224210/handoffs/F074-handoff.md

## Commands run
`npx vitest run` (landing, AS-002, AS-165, AS-020 files) (0)
`npx playwright test AS-001-...-landing.spec.ts AS-020.spec.ts --project=desktop-chromium` (0, 5 passed)
`npm run lint` (0)
`npm run typecheck` (0, after deleting stale generated .next/types)
`npm test` (full, coverage) (1568 passed; the one failure AS-169 typecheck was stale .next/types after moving page.tsx; rerun alone after cleaning: 0)

## Decisions made
- Moved page into route group (marketing) per spec; URL stays "/". Root layout unchanged (already theme-dark).
- Hero CTA is a link to /registracija styled as a button (named "Registruj svoj lokal"), distinct from nav "Registracija" to avoid ambiguous queries.
- Nav data in src/lib/landing/nav.ts (pure, testable). Language switch reuses existing LocaleSwitcher + cookie.
- Added tests/helpers/resolve-async.tsx to render async server components in jsdom.
- No Supabase/MCP use (static page).

## Out-of-scope work needed
- Further landing sections (features, pricing, contact) belong to later M8 features.
- Mobile (pixel-7) e2e not enabled for this spec (REQUIRED_SPECS applies to guest specs only); layout is responsive via flex-wrap but no screenshot was taken.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Skeleton/empty/error states not added, the static landing has no data fetch; the only error path (language save failure toast) already exists in LocaleSwitcher.

## Notes for the next worker
- After moving/renaming app routes, delete .next/types and .next/dev/types or AS-169 typecheck fails on stale validator.ts.
- Manual check: open /, see name + orange CTA; click English, text switches; reload, stays English.
