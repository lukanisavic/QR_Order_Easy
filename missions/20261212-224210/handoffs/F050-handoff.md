# Handoff: F050 — Pravila promjene statusa na serveru

## Status
COMPLETE

## Assertions covered
AS-131: PASS — live test: staff/owner walk pending→accepted→preparing→ready→served; skipping/backwards/terminal transitions fail (RPC and direct UPDATE), row unchanged.
AS-061: PASS — live test: anon cannot UPDATE/INSERT orders nor call set_order_status; row stays pending.
AS-130: PASS — live test: reject without reason (undefined/empty/whitespace) fails in RPC and in direct UPDATE; >300 chars fails; with reason stored trimmed + rejected_at.

## Files changed
supabase/migrations/20261217140000_order_status_rules.sql
src/lib/orders/status.ts
src/lib/supabase/database.types.ts
tests/unit/AS-131-AS-130-order-status-logic.test.ts
tests/unit/AS-131-AS-061-AS-130-order-status-live.test.ts
missions/20261212-224210/handoffs/F050-handoff.md

## Commands run
Supabase MCP apply_migration order_status_rules (ok); list_migrations (verified); execute_sql (schema introspection, leftover-data check = 0)
`npx vitest run tests/unit/AS-131` (0) — 9 passed (3 logic + 6 live)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — full suite

## Decisions made
- Enforced in DB: trigger private.orders_status_flow (before insert/update on orders, fires for every request with auth.uid() not null, i.e. owner/staff/superadmin through the API; service_role/migrations are exempt). RPC public.set_order_status(order_id, new_status, reason) is SECURITY INVOKER so RLS (venue isolation, venue live) applies; it returns {ok,...}|{ok:false,error: not_found|invalid_transition|reason_required|reason_too_long}.
- Trigger overwrites accepted_at/preparing_at/ready_at/served_at/rejected_at and accepted_by/served_by from now()/auth.uid(); client-forged values are discarded; changing those columns without a status change is rejected. Names are snapshotted by existing orders_snapshot_staff_names_trg (trigger named orders_flow_trg sorts before it).
- Authenticated INSERT into orders must be status pending with no status fields (closes bypass of the flow via insert).
- Anon has no grants on orders and no EXECUTE on set_order_status (revoked from public, anon).
- database.types.ts: added set_order_status manually (same shape gen would emit) instead of full regeneration.
- Used migration timestamp 20261217140000 in repo; live applied version is 20261217210445 (same pattern as earlier features).

## Out-of-scope work needed
- Staff UI (accept/reject/advance buttons) belongs to M6 (F056/F057); should call rpc set_order_status and map error keys to Serbian text.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: service_role/no-JWT sessions are exempt from the flow trigger so tests/admin seeding can create orders in any status.

## Notes for the next worker
Manual verification (3 steps, executed live through the test): 1) staff calls set_order_status(id,'accepted') → accepted_by = staff id, accepted_at set; 2) calling 'served' directly returns invalid_transition; 3) 'rejected' with empty reason returns reason_required, with reason succeeds. Side effects: other venue's order stays pending, owner of venue B gets not_found for venue A's order; no other tables changed. Supabase MCP used for schema introspection and apply_migration.
