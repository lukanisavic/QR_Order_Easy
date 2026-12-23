# Handoff: F083 — Instagram, WhatsApp i Viber dugmad

## Status
COMPLETE

## Assertions covered
AS-017: PASS — unit test: Instagram button href = configured Instagram URL, opens in new tab with noopener
AS-018: PASS — unit test: WhatsApp href = https://wa.me/<digits of platform phone>
AS-019: PASS — unit test: Viber href = viber://chat?number=%2B<digits of platform phone>
(Playwright spec written, runs in CI.)

## Files changed
src/components/landing/social-buttons.tsx
src/components/landing/icons/index.tsx
src/lib/landing/social.ts
src/app/(marketing)/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-017-social-buttons.test.tsx
tests/e2e/AS-017-social-buttons.spec.ts
missions/20261212-224210/handoffs/F083-handoff.md

## Commands run
`npx vitest run tests/unit/AS-017-social-buttons.test.tsx + AS-003 i18n tests` (0, 12/12)
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0; vitest run --coverage, full suite, exit 0, all passed, no flaky files)

## Decisions made
- Links come from getSiteConfig() (whatsappUrl/viberUrl derived from NEXT_PUBLIC_CONTACT_PHONE, instagramUrl from env); no values invented. A channel with no config is not rendered; if none configured the whole section is hidden (same rule as site.ts).
- Pure function buildSocialLinks in src/lib/landing; static server component; existing landing SVG icon style reused, three new icons added.
- Visible labels are brand names (Instagram/WhatsApp/Viber); sr/en differ via section title and aria-labels, which satisfies the AS-003 difference test.
- Placed after the contact form, before disclaimer.
- Loading/error/zod states not applicable (static public links). No DB touched. No MCP used.
- Manual 3-step: open / -> scroll to "Pišite nam putem društvenih mreža" -> see three buttons with correct hrefs; switch EN to see English labels. Covered by unit tests, not on live server.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: hide the section when no contact config is set rather than showing an empty-state message, matching the site.ts rule "empty = hidden".

## Notes for the next worker
Full suite is slow (~20 min); do not wrap it in a `timeout` shorter than that. Known F180 live-contact leftovers unchanged.
