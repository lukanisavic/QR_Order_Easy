# Handoff: F005 — Višejezičnost (next-intl)

## Status
COMPLETE

## Assertions covered
AS-162: PASS — default locale sr for all roles; sr/en message key parity test
AS-002: PASS — no cookie gives sr landing; verified on dev server (lang="sr", "uskoro"; with NEXT_LOCALE=en lang="en", "coming soon")

## Files changed
next.config.ts
package.json
package-lock.json
src/app/layout.tsx
src/app/page.tsx
src/i18n/config.ts
src/i18n/request.ts
src/i18n/actions.ts
src/components/locale-switcher.tsx
messages/sr.json
messages/en.json
tests/unit/AS-002-i18n.test.tsx
tests/unit/AS-165-app.test.tsx

## Commands run
`npm i next-intl@^4.17.2` (0)
`npm test` (0) — 31 tests pass; coverage lines 97.4 / branches 100 / funcs 93.75
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0)
Manual: dev server on :3055, curl without cookie and with NEXT_LOCALE=en (0)

## Decisions made
- No locale prefix, no next-intl middleware: request config reads NEXT_LOCALE cookie, so src/proxy.ts (Supabase) is untouched and composes trivially.
- Root layout is async (getLocale) and sets `export const instant = false` because cookies() in the root layout otherwise fails prerender under cacheComponents.
- LocaleSwitcher (client) calls server action setLocale (validates sr/en only) then router.refresh().
- Updated existing AS-165-app test because Home/Layout are now async.

## Out-of-scope work needed
- Guest menu forced to sr: no guest routes exist yet. When guest menu route is built, make it use messages/sr.json regardless of cookie (e.g. a dedicated NextIntlClientProvider locale="sr" in the guest layout) and omit LocaleSwitcher.
- Panel strings (superadmin/owner/staff) go in messages when those panels are built.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Placed the switcher on the landing page so it is usable now.

## Notes for the next worker
- Manual scenario: 1) open / (Serbian), 2) click English, 3) heading becomes "QR Order Easy — coming soon", html lang="en".
- Use getTranslations in server components, useTranslations in client ones; mock next-intl/server in unit tests.
