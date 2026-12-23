# Handoff: F181 — Kontakt email: signal greške, timeout, stvarno slanje

## Status
COMPLETE

## Assertions covered
AS-015: PASS — submitContact reads the notify result and reports not_configured/send_failed to Sentry (captureMessage, tags area=contact_email + reason, no personal data); Resend call has a 5 s timeout; production env check; one real send delivered.

## Files changed
src/lib/email/contact.ts
src/lib/email/env-check.ts
src/lib/landing/contact.ts
src/instrumentation.ts
tests/unit/AS-015-contact-email.test.ts
missions/20261212-224210/tech-decisions.md
missions/20261212-224210/handoffs/F181-handoff.md

## Commands run
`npx vitest run tests/unit/AS-015 tests/unit/AS-013 tests/unit/AS-016` (0) — 61 passed
Same AS-015 file with src fixes stashed (1) — 3 new tests fail (not_configured Sentry, send_failed Sentry, timeout), proving they need the fix
`npx tsc --noEmit` (0)
`npx eslint src/lib src/instrumentation.ts tests/unit/AS-015*` (0)
One-off real send script (0, deleted, not committed) — output: status sent, Resend id 01a2a34b-87fa-7b32-8de7-a2046cecf63d
`npm test` (0) — 237 files, 1697 tests passed, coverage 95.8% lines
Supabase MCP not needed: no DB change; the test message was not stored in contact_messages.

## Decisions made
- Reporting lives in submitContact (reads notify result) via Sentry.captureMessage with tags; sendContactEmail still captures the exception for send_failed, so a send failure yields two Sentry events with different shapes (acceptable, tagged one is the alert signal).
- Timeout is Promise.race with 5000 ms (exported CONTACT_EMAIL_TIMEOUT_MS), timer cleared in finally; timeout yields send_failed, storage result unaffected.
- Env check (src/lib/email/env-check.ts) runs in instrumentation register for the nodejs runtime; warns (console + Sentry) only when NODE_ENV=production, logs names of missing vars only.
- CONTACT_FROM_EMAIL is on resend.dev (verified by grep count only); documented in tech-decisions that a verified domain is needed before launch.
- README not changed (no email section exists); documentation went to tech-decisions.md.

## Out-of-scope work needed
- Before public launch: verify a domain in Resend/DNS and set CONTACT_FROM_EMAIL on it (user action) — add to end-of-mission checklist.
- Stale comment in tests/unit/AS-016-contact-live.test.ts ~line 84 (no email service connected).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Used one-off script with the Resend SDK for the real send (subject "[QR Order Easy] probna kontakt poruka"); only id/status printed.

## Notes for the next worker
- Full suite flaky files: none. No leftover test data (no DB writes).
