# Handoff: F041 — Logo i boja lokala na meniju

## Status
COMPLETE

## Assertions covered
AS-098: PASS — GuestHeader renders logo when venue_logo_url is set; renders coloured accent bar using var(--brand-color) CSS variable when venue_brand_color is set; both are hidden when null. buildBrandStyle() applies --brand-color as inline style on the <main> element so it cascades page-wide. 14/14 unit tests pass. Full suite 727/727 passed, branches 90.55%.

## Files changed
src/app/m/[token]/page.tsx — Import GuestHeader + buildBrandStyle; replace inline header JSX with <GuestHeader>; apply buildBrandStyle() on <main> for page-wide --brand-color availability.
src/components/guest/header.tsx — New: GuestHeader component (logo, venue name, table name, brand accent bar). Receives venueName, tableName, logoUrl, brandColor props.
src/lib/guest/branding.ts — New: pure buildBrandStyle(brandColor) helper: returns { "--brand-color": hex } as CSSProperties when brandColor is non-null, undefined otherwise. No I/O, testable in unit tests.
tests/unit/AS-098-guest-branding.test.tsx — New: 14 unit tests covering buildBrandStyle pure function (3), GuestHeader logo shown/hidden (2), brand accent bar shown/hidden (2), CSS var reference in style attribute (1), venue/table names (3), cross-venue isolation (2), disabled-state guard (1).
tests/e2e/AS-098-guest-branding.spec.ts — New: 4 e2e tests for brand colour CSS variable on live page, logo img src attribute, no branding elements when null, isolation from another venue's colour.

## Commands run
`npm run typecheck` (0) — no type errors
`npm run lint` (0) — no lint errors
`npx vitest run "tests/unit/AS-098" --reporter=verbose` (0) — 14/14 unit tests pass
`npm test` (0) — 727/727 tests pass; branches 90.55%, lines 94.86%, functions 92.51% (all above 90% threshold)
`git commit` (0) — commit 8697118 feat(F041)
`git push origin main` (0)
`mcp__supabase__execute_sql` — verified live schema: venues.brand_color is text with CHECK constraint (hex #RRGGBB or NULL), venues.logo_url is nullable text; no migration needed (schema from earlier migrations).

## Decisions made
- Applied --brand-color CSS variable on the <main> element (via buildBrandStyle) so it's available page-wide to all future components (cart, buttons, etc.), not just inside the header.
- GuestHeader consumes the CSS variable for the accent bar via `style={{ backgroundColor: "var(--brand-color)" }}` rather than receiving the raw hex string — this keeps the CSS variable approach consistent.
- Used `bar.getAttribute("style")` in unit test to verify "var(--brand-color)" in the raw style attribute, since toHaveStyle() resolves CSS variables and can't match them by name.
- GuestHeader shows brandColor as a prop for the conditional (whether to render the accent bar at all), but the bar itself uses var(--brand-color) to pick up whatever the CSS cascade provides — this is the correct separation.
- No migration needed: brand_color and logo_url columns in venues table, plus the get_guest_menu RPC that returns them, were all created in F040 migrations.
- Kept all existing data-testid values intact (venue-logo, venue-name, table-name) to avoid breaking F040's e2e tests.
- Added afterEach(cleanup) explicitly in the unit test file to prevent DOM accumulation across @testing-library/react renders in the same process.

## Out-of-scope work needed
- Cart functionality (add/remove items, quantities): F042
- Order submission: F043
- Call waiter / pay request: F046
- Real-time order status: F043 or later

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Applied --brand-color CSS variable on <main> element (not just on the <header> element) so it is page-wide available for future features (cart buttons, product highlights). The spec says "Glavna boja lokala kao CSS varijabla" without specifying scope; page-wide is the more useful default.

## Notes for the next worker
- data-testid="guest-header" on the outer <header> element in GuestHeader; data-testid="brand-color-bar" on the accent div; data-testid="venue-logo" on the img.
- The brand colour CSS variable --brand-color is set on data-testid="guest-menu" (the <main> element). E2e tests can read it with page.evaluate(() => document.querySelector('[data-testid="guest-menu"]').style.getPropertyValue("--brand-color")).
- venues.brand_color has CHECK constraint: must match ^#[0-9a-fA-F]{6}$ or be NULL. The RPC already returns it.
- The accent bar is aria-hidden="true" because it is decorative.
- buildBrandStyle is in src/lib/guest/branding.ts — a pure function safe to import anywhere (no server-only).
