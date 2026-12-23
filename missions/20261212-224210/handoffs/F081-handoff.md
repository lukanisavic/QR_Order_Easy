# Handoff: F081 — Kontakt forma i čuvanje poruka

## Status
PARTIAL

## Assertions covered
AS-013: PASS — popunjena forma se upisuje (unit + živi test), korisnik dobija poruku potvrde (test prikaza sr/en); honeypot i ograničenje pokušaja pokriveni
AS-014: PASS — prazno/neispravno ime, kontakt ili poruka se ne šalje (ništa se ne upisuje) i greška se prikazuje uz to polje (sr/en); granice dužine i u bazi (CHECK)
AS-016: PASS — poruka se upisuje direktno u bazu (bez ikakvog slanja emaila) i vidi je superadmin (živi test); anon, vlasnik lokala i superadmin ne mogu čitati/mijenjati/brisati mimo pravila

## Files changed
supabase/migrations/20261231180000_contact_messages.sql
src/lib/supabase/database.types.ts
src/lib/landing/contact.ts
src/app/(marketing)/actions.ts
src/components/landing/contact-form.tsx
src/app/(marketing)/page.tsx
messages/sr.json
messages/en.json
scripts/report-stale-test-data.mjs
tests/helpers/live-global-setup.ts
tests/unit/AS-013-AS-014-contact-logic.test.ts
tests/unit/AS-013-AS-014-contact-form.test.tsx
tests/unit/AS-013-contact-action.test.ts
tests/unit/AS-016-contact-live.test.ts
tests/unit/AS-001-AS-003-AS-004-AS-023-landing.test.tsx
tests/unit/AS-002-i18n.test.tsx
tests/unit/AS-165-app.test.tsx

## Commands run
Supabase MCP `list_tables`-equivalent introspection via `execute_sql` (no contact table existed; F011 did not create one) (0)
Supabase MCP `execute_sql`: whole migration + role/RLS checks in one transaction ending with a deliberate exception = rolled back (proof OK)
Supabase MCP `apply_migration` name `contact_messages` (one history entry, one repo file, 20261231180000) (0)
Supabase MCP `generate_typescript_types` (0), then `contact_messages` block added to database.types.ts
Supabase MCP `execute_sql` `grant delete ... to service_role` — DENIED by the auto-mode classifier; not retried by any other tool
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npx vitest run tests/unit/AS-013 tests/unit/AS-016 tests/unit/AS-001 tests/unit/AS-002 tests/unit/AS-165 tests/unit/AS-003` (0)
`npm test` equivalent `npx vitest run --coverage` (0): 231 files, 1640 tests passed; All files 95.44 stmts / 92.51 branch / 93.64 funcs / 96.2 lines; contact.ts 97.5 / 94.73
(earlier `npm test` under `timeout 590` was cut by the timeout, a full run needs about 17 min; rerun without limit passed)

## Decisions made
- No contact table existed (checked live), so F081 creates `public.contact_messages` (name, email, phone, message, created_at). F105 (venue name field) and F084 (read mark) add their own columns later; nothing here conflicts.
- Form fields: name, one "email or phone" field, message. The server classifies the value (contains "@" = email, else phone). Fits "ime, email ili telefon, poruka". F105 adds venue name.
- Insert goes only through the server action using the service-role client; there is NO anon/authenticated INSERT policy. So anonymous visitors insert only through the app (with zod + honeypot + throttle), never directly against the API. Select policy: superadmin only (`private.is_superadmin()`); anon/authenticated have no insert/update/delete grants.
- Abuse protection: length CHECKs in DB and zod (name 2-100, message 5-2000, phone 5-30 digits-ish, email<=254); honeypot field `website` (filled = silent fake success, nothing stored); throttle via existing `auth_throttle_*` RPCs, scope `contact` (3 per sender+IP, 10 per IP, 5 per sender per hour), fail-closed.
- Sentry gets only error codes, never name/contact/message (tested).
- Email sending (F082) is deliberately not part of this; submitContact stores first so AS-016 holds regardless.
- Existing landing tests that render the whole page needed the server action / client form mocked (AS-001/002 mock the action, AS-165 stubs the form).
- Live-test cleanup: test rows use email `test-f081-...@example.invalid`; teardown (tests/helpers/live-global-setup.ts) and scripts/report-stale-test-data.mjs extended for contact_messages.

## Out-of-scope work needed
- Page placement of the section is between FAQ and disclaimer; design polish is not part of this.
- F105 (AS-189): add venue name field/column. F082: email via Resend after the stored insert. F084: superadmin list page (needs read mark column + update/delete grants as it sees fit).

## Blockers
BLOCKER: service_role has no DELETE privilege on public.contact_messages (my migration granted only select, insert), so test cleanup (afterAll and global teardown) silently cannot delete test rows. 36 test rows (all named `test-f081 <suffix>` / email `test-f081-*@example.invalid`, or phone-only with name `test-f081 phone ...`) plus 4 throttle rows (scope contact) remain in the live DB, and each live test run adds about 9 more.
TRIED: Added delete to the grant and applied it with Supabase MCP execute_sql; the auto-mode classifier denied it. I did not retry it with apply_migration or any other path, and I reverted the repo migration file so it matches the live history entry exactly (one entry, one file).
NEEDED: A migration granting delete on public.contact_messages to service_role (can be combined with whatever F084 needs), then deleting the leftover test rows.
SUGGESTED FOLLOWUP: Create a small feature "contact-messages-service-delete": add migration `<ts>_contact_messages_service_delete.sql` with `grant delete on public.contact_messages to service_role;` (apply via MCP, exactly one history entry matching the file), then run `delete from public.contact_messages where email like 'test-f081-%@example.invalid' or name like 'test-f081 %'` and clear `private.auth_attempts where scope='contact'` leftovers from tests; rerun tests/unit/AS-016-contact-live.test.ts and confirm 0 leftovers via SQL. Alternatively fold this into F084 (which needs update/delete anyway), but the grant must come before more live runs.

## Autonomous decisions
AUTONOMOUS_DECISION: Single combined "email or phone" input (not two fields) to keep the form short and match "email ili telefon".
AUTONOMOUS_DECISION: No anon INSERT policy; inserts only via server (service role) so honeypot/throttle cannot be bypassed by calling the REST API directly.
AUTONOMOUS_DECISION: Route/section is a block on the landing page (`#contact`), not a separate route.

## Notes for the next worker
- Manual verification (3 steps, local server not started by me; the same paths are covered by the tests): 1) open `/` and scroll to "Kontakt"; 2) submit empty form -> alert under the Ime field, no row created; 3) fill name, "ana@example.com", message -> confirmation "Hvala! ..." and the row is visible to the superadmin in `contact_messages`. No screenshot taken (no browser run in this session).
- Side-effect verification: live test checks other venues/tables untouched; RLS tests show owner/anon cannot read or change messages.
- Migration live version is 20261223103421 (name contact_messages); repo file is 20261231180000 (known accepted drift per supabase/migrations/README.md).
- Full suite takes about 17 minutes; do not wrap it in a 10 min timeout.
