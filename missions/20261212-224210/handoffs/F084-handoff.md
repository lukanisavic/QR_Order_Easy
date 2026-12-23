# Handoff: F084 — Superadmin: kontakt poruke

## Status
COMPLETE

## Assertions covered
AS-055: PASS — superadmin vidi listu primljenih poruka (najnovije prvo, oznaka Novo/Pročitano, stranice po 20); unit (UI + logika) i živi testovi; anon/vlasnik nemaju pristup

## Files changed
supabase/migrations/20261231200000_contact_messages_admin.sql
src/lib/supabase/database.types.ts
src/lib/admin/contact-messages.ts
src/app/admin/poruke/page.tsx
src/app/admin/poruke/actions.ts
src/components/admin/contact-messages-section.tsx
src/components/admin/contact-message-actions.tsx
src/app/admin/layout-content.tsx
messages/sr.json
messages/en.json
tests/unit/AS-055-contact-messages-logic.test.ts
tests/unit/AS-055-contact-messages-ui.test.tsx
tests/unit/AS-055-contact-messages-live.test.ts
tests/unit/AS-016-contact-live.test.ts
missions/20261212-224210/handoffs/F084-handoff.md

## Commands run
Supabase MCP `execute_sql`: the whole migration + owner/anon/superadmin checks in one DO block ending in a deliberate exception (rolled back; result: owner update/delete 0 rows, owner/superadmin name update denied, anon delete denied, superadmin read_at update 1 and delete 1) (0)
Supabase MCP `apply_migration` name `contact_messages_admin` (one history entry; repo file 20261231200000) (0)
Supabase MCP `list_migrations` (confirmed exactly one new entry) (0)
Supabase MCP `execute_sql` leftover query (select only): 0 test rows, venues, users (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npx vitest run --coverage` (0): 236 files, 1681 tests passed; All files 95.1 stmts / 92.36 branch / 93.2 funcs / 95.8 lines
`npx vitest run tests/unit/AS-016` after fixing two F081 assertions (0)

## Decisions made
- New migration adds `read_at timestamptz`; `grant update (read_at)` (column-level only) and `grant delete` to authenticated; update/delete policies USING/WITH CHECK `private.is_superadmin()`. Owners/staff/anon get no row access (proved in rolled-back transaction and live tests). Message content (name, message, ...) stays immutable even for superadmin.
- Page `/admin/poruke` (server component) + nav link in the admin layout; Server Action `changeContactMessageAction` (zod + role check + RLS), logic in `src/lib/admin/contact-messages.ts` (pure, tested).
- Pagination: 20 per page via `.range()` with `count: "exact"`, ordered by created_at desc then id desc, `?page=N` links; no query ever loads everything, so no 1000-row silent cap.
- Delete has a confirm dialog (follow-up decision); mark read/unread toggle.
- F081 live tests that asserted "superadmin/owner cannot delete" were updated to the new reality (superadmin still cannot edit content; owner delete removes 0 rows).
- Playwright flow not added: no e2e infra for superadmin login exists in repo tests; covered with component tests and live RLS tests instead.

## Out-of-scope work needed
- Manual 3-step scenario (not run in browser): 1) log in as superadmin, open "Poruke" in the nav; 2) submit a contact form on the landing page and see it at top as "Novo"; 3) click "Označi pročitano", then delete with confirmation.
- Unread count badge in nav was not requested; not done.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Included mark-unread and delete (spec says "oznaka pročitano" and requires delete confirmation dialogs) and page size 20.

## Notes for the next worker
- MCP: Supabase `execute_sql` (read-only/rolled-back proof, leftover check), `apply_migration`, `list_migrations`.
- Live migration version is 20261223123739 while repo file is 20261231200000 (same known drift as earlier migrations; README accepts it).
- Tests clean up with delete by id; global teardown also covers `test-%@example.invalid` contact rows.
