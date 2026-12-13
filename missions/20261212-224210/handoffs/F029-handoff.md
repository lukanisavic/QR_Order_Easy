# Handoff: F029 — Redosljed kategorija

## Status
COMPLETE

## Assertions covered
AS-066: PASS — unit (pure moveId/reorderCategories, server action, component) + Playwright (desktop + pixel-7): owner moves categories up/down, order persisted in DB (position order, same query the guest menu uses) and survives reload

## Files changed
src/lib/menu/categories.ts
src/app/panel/kategorije/actions.ts
src/components/panel/categories-manager.tsx
src/components/panel/categories-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-066-categories-reorder-logic.test.ts
tests/unit/AS-063-categories-action.test.ts
tests/unit/AS-063-categories-manager.test.tsx
tests/e2e/AS-066.spec.ts
missions/20261212-224210/handoffs/F029-handoff.md

## Commands run
`npm test` (0, coverage 94% statements)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-066.spec.ts` (0, 2 passed)
CI run polled after push (see Notes)

## Decisions made
- Up/down buttons (no drag) per spec. Action receives the full ordered id list; server verifies it equals exactly the venue's categories, then sets position = index+1 filtered by id + venue_id. Owner-only, zod validated, Sentry on unexpected errors, revalidatePath only /panel/kategorije.
- No migration/RLS change; existing position column and RLS used.
- Guest menu page does not exist yet; guest ordering is `order by position`, verified in e2e through the same query.

## Out-of-scope work needed
Guest menu page must order categories by position ascending (future guest-menu feature).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Updates are sequential per-row (small lists, no transaction/RPC) to avoid a new migration.

## Notes for the next worker
- Manual scenario: 1) open /panel/kategorije with 3 categories; 2) press up on the third; 3) reload, order is kept.
- No MCP used.
