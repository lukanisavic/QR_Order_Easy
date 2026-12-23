# Handoff: F105 — Polja kontakt forme

## Status
COMPLETE

## Assertions covered
AS-189: PASS — forma ima ime, naziv lokala, email ili telefon, poruku (sr+en labele, zod, DB kolona venue_name, tekst emaila, admin lista); tests/unit/AS-189-contact-fields.test.tsx + azurirani AS-013/014/015/016/055 testovi

## Files changed
supabase/migrations/20261231210000_contact_messages_venue_name.sql
src/lib/supabase/database.types.ts
src/lib/landing/contact.ts
src/app/(marketing)/actions.ts
src/components/landing/contact-form.tsx
src/lib/email/contact.ts
src/lib/admin/contact-messages.ts
src/components/admin/contact-messages-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-189-contact-fields.test.tsx
tests/unit/AS-013-AS-014-contact-form.test.tsx
tests/unit/AS-013-AS-014-contact-logic.test.ts
tests/unit/AS-013-contact-action.test.ts
tests/unit/AS-015-contact-email.test.ts
tests/unit/AS-016-contact-live.test.ts
tests/unit/AS-055-contact-messages-ui.test.tsx
missions/20261212-224210/handoffs/F105-handoff.md

## Commands run
Supabase MCP `execute_sql`: ALTER + CHECK probe in a transaction ending in ROLLBACK (0 contact messages; bad venue_name rejected)
Supabase MCP `apply_migration` name `contact_messages_venue_name` (file 20261231210000) (0)
Supabase MCP `list_migrations`: exactly one new entry (0)
`npx vitest run` affected files incl. AS-003 and AS-165 (0; 13 files, 116 tests)
`npx tsc --noEmit` (0); `npx eslint src tests/unit/AS-189*` (0)
`npm test` (vitest run --coverage, full, foreground-equivalent) (0): 237 files, 1692 tests passed; coverage 95.1% stmts
Supabase MCP leftover query: contact_messages 0; the 24 test-% venues / 10 test-% users are older (other features, last from 11:33 UTC, not from F105 runs)

## Decisions made
- New nullable column contact_messages.venue_name with CHECK 2-100 chars; nullable only so existing rows stay valid (never drop data). Server/zod always require it for new messages.
- RLS and grants unchanged (column added only; table-level grants cover it; verified policies untouched).
- Form field key is venueName (zod + form), DB column venue_name; error key venueNameInvalid (sr+en).
- Admin list shows the venue name under the sender name (omitted for legacy rows); email text has "Naziv lokala: ...".
- Phone-or-email stays a single "contact" field (existing F081 design).

## Out-of-scope work needed
Pre-existing leftover test-% venues/users in the live DB from earlier features (f031, f148, e2e-f154, f16, f173); a cleanup worker could remove them.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: venue name is required (2-100) in form/zod because the clarified spec lists it as a form field; DB column nullable for legacy rows.

## Notes for the next worker
Manual check: 1) open landing #contact, 2) fill name, venue, email/phone, message and send, 3) see it in /admin/poruke with venue name. Resend is not called in tests (VITEST guard / mocked).
