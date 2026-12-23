# Handoff: F082 — Slanje kontakt poruke na email (Resend)

## Status
COMPLETE

## Assertions covered
AS-015: PASS — mocked Resend client receives to=CONTACT_TO_EMAIL, from=CONTACT_FROM_EMAIL, message body, reply_to=sender email; failures go to Sentry without personal data and never affect the stored result.

## Files changed
src/lib/email/contact.ts
src/lib/landing/contact.ts
tests/unit/AS-015-contact-email.test.ts
package.json
package-lock.json
missions/20261212-224210/handoffs/F082-handoff.md

## Commands run
`npm install resend` (0) — resend 6.51.0
`npx vitest run tests/unit/AS-015 tests/unit/AS-013 tests/unit/AS-002` (0) — 63 passed
`npx tsc --noEmit` (0)
`npx eslint src/lib tests/unit/AS-015*` (0)
`npm test` (0) — 233 files, 1657 tests passed, with coverage
Supabase MCP execute_sql: leftover check on contact_messages (0 test rows)

## Decisions made
- sendContactEmail(msg, client?) never throws; returns { ok } or { ok:false, reason }. Sentry gets only a generic error name, never the Resend message text (could contain addresses).
- submitContact gets an optional 4th param `notify` (default sendContactEmail), called only after a successful insert, inside its own try/catch, so storage never depends on email.
- Safety: without an injected client and with VITEST set, nothing is sent, so existing live tests (AS-016) can never send real email even though .env has real keys. Tests use a mocked client with example.invalid addresses.
- Email text is Serbian (internal to platform operator), not in messages/*.json since it is not user-facing UI.
- Resend SDK API (emails.send with replyTo, returns {data,error}) checked against installed resend 6.51.0 types.

## Out-of-scope work needed
- Real delivery smoke test with the real key was not run (would email the user's address); do once manually if desired. Without a verified domain Resend only delivers to the account address.
- The comment in tests/unit/AS-016-contact-live.test.ts line 84 says no email service is connected; now slightly stale.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: reply_to is only set when the sender typed an email (phone-only senders get none), per clarified spec.

## Notes for the next worker
- Manual verification: 1) set env, 2) submit the landing form with a test-named contact, 3) check platform inbox; not executed to avoid real email.
- Full suite flaky files: none observed.
