# Handoff: F182 — Društvene mreže: normalizacija linkova i pravi e2e

## Status
COMPLETE

## Assertions covered
AS-017: PASS — Instagram value (@handle, handle, full URL) normalised to https://instagram.com/<handle>; foreign/malformed rejected; e2e hard assertion (visible, exact href, target=_blank, rel noopener).
AS-018: PASS — WhatsApp href exact in e2e; 00-prefixed number handled, local 061... hidden.
AS-019: PASS — Viber href exact in e2e; same phone rules.

## Files changed
src/config/site.ts
src/lib/email/env-check.ts
src/instrumentation.ts
playwright.config.ts
tests/e2e/AS-017-social-buttons.spec.ts
tests/unit/AS-017-social-buttons.test.tsx
missions/20261212-224210/handoffs/F182-handoff.md

## Commands run
`npx vitest run tests/unit/AS-017 AS-039 AS-010 AS-015-contact-email` (0) — 43 passed (includes sr/en AS-003-adjacent social tests)
`npx tsc --noEmit` (0); `npx eslint` on changed files (0)
`npx playwright test tests/e2e/AS-017-social-buttons.spec.ts --project=desktop-chromium` (0) — 3 passed
Same e2e with SocialButtons forced to return null (1) — 3 failed (toBeVisible), proving the e2e is no longer vacuous; change reverted
`npm test` (0) — 237 files / 1702 tests passed, coverage run, foreground; no flaky files

## Decisions made
- phoneDigits now requires "+" or "00" prefix, strips 00, requires 1-15 digits starting 1-9; else "" (button hidden). Lower bound kept at 1 digit because existing AS-039 test uses "+38164".
- Instagram normalisation lives in getSiteConfig via normalizeInstagram; handle regex [A-Za-z0-9._]{1,30}, no "..".
- E2E env values fixed in playwright.config.ts webServer.env (not secrets; override .env), instead of ci.yml, so local and CI behave identically.
- Production env check: added missingSocialEnv/warnIfSocialMisconfigured (NEXT_PUBLIC_INSTAGRAM_URL, NEXT_PUBLIC_CONTACT_PHONE) wired in instrumentation.ts; spec says "three NEXT_PUBLIC_* social vars" but only two env vars exist (WhatsApp/Viber derive from the phone).

## Out-of-scope work needed
None. Note NEXT_PUBLIC_* are inlined at build time, so the runtime check only reflects the server process env.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: two env vars checked rather than three, since whatsapp/viber URLs derive from the phone var.

## Notes for the next worker
No MCP used, no DB changes.
