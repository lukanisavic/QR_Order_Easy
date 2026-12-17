# Handoff: F145 — Gost i vlasnik vide isti redosljed kategorija (tie-breaker)

## Status
COMPLETE

## Assertions covered
AS-066: PASS — live test (anon RPC vs panel query, equal position, reversed alphabetical/created_at) failed on old function and passes on new one

## Files changed
supabase/migrations/20261217100000_get_guest_menu_category_tiebreak.sql
tests/unit/AS-066-guest-category-tiebreak-live.test.ts
missions/20261212-224210/handoffs/F145-handoff.md

## Commands run
`npx vitest run tests/unit/AS-066-guest-category-tiebreak-live.test.ts` (1, before migration, expected fail)
Supabase MCP apply_migration get_guest_menu_category_tiebreak (ok)
Supabase MCP execute_sql pg_get_functiondef check: contains "c.created_at, c.id", anon EXECUTE true
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) 755 passed, coverage 93.99% stmts / 90.61% branches
`npm run build` (0)

## Decisions made
- New migration 20261217100000 sorts after all existing; only the category order-by changed (position, created_at, id).
- Panel/admin category lists (categories-section, products-section, venue-menu-section) already use position, created_at, id; no code change needed. The "max position" queries in actions.ts are not listings.
- Live DB updated via MCP with same SQL as migration file.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
Products in get_guest_menu still sort by position, name (not in scope).
