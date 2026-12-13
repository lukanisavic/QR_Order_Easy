# Handoff: F027 — Okvir panela vlasnika i navigacija

## Status
COMPLETE

## Assertions covered
AS-038: PASS — unit (nav, sidebar, layout redirect staff->/osoblje, per-page PageGuard) + Playwright AS-037 spec (staff HTML contains no panel markers on all 7 owner paths)

## Files changed
src/components/panel/sidebar.tsx
src/lib/panel/nav.ts
src/app/panel/layout-content.tsx
messages/sr.json
messages/en.json
tests/unit/AS-038-panel-nav.test.ts
tests/unit/AS-038-panel-sidebar.test.tsx
tests/unit/AS-162-panel-language.test.tsx (added usePathname to next/navigation mock)

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0 after fixing AS-162 mock; 416 tests)
`npx playwright test AS-037 AS-162 AS-034` (0, 10 passed)

## Decisions made
- Sidebar is rendered inside the layout AFTER requireRole("panel"), so staff/anonymous never receive it; every page keeps its own PageGuard (AS-037 page-guards test passes).
- Collapsing menu is a simple client toggle (aria-expanded) instead of Sheet, hidden below md breakpoint; nav pure logic in src/lib/panel/nav.ts.
- "Porudžbine" links to /panel/porudzbine, which does not exist yet (spec lists it).
- "Moj nalog" -> /nalog and language switch (PanelLanguageSwitch) kept in layout per orchestrator note.
- No MCP used (feature has no live-state touch).

## Out-of-scope work needed
- /panel/porudzbine page does not exist (404 until the owner-orders feature creates it; must use PageGuard area="panel").
- No screenshot artifact captured.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: custom toggle instead of Sheet for mobile menu to keep it simple and SSR-safe.

## Notes for the next worker
Manual scenario (3 steps): 1) log in as owner -> /panel shows sidebar with 8 links + Moj nalog; 2) at 375px width press "Meni" to expand; 3) log in as staff and open /panel/stolovi -> redirected to /osoblje.
