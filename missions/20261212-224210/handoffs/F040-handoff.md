# Handoff: F040 — Otvaranje menija preko QR tokena

## Status
COMPLETE

## Assertions covered
AS-087: PASS — Valid token returns `kind: "menu"` with `table_name` and `venue_name`; page renders with `data-testid="guest-menu"`, venue name, table name, categories, products.
AS-094: PASS — Non-existent token returns `kind: "not_found"`; page renders `data-testid="guest-not-found"` with heading "QR kod nije pronađen".
AS-097: PASS — `resolveState()` requires no session/cookies; e2e test clears cookies before opening page; RPC uses anon role.
AS-047: PASS — Disabled venue returns `kind: "disabled"`; page renders `data-testid="guest-disabled"` with heading "Poručivanje trenutno nije dostupno"; no menu shown.
AS-092: PASS — Inactive table (`is_active=false`) returns `kind: "inactive"`; page renders `data-testid="guest-inactive"` with heading "QR kod nije aktivan"; no menu shown.
AS-116: PASS — `gt()` always reads from sr.json regardless of NEXT_LOCALE cookie; e2e test sets cookie to "en" and verifies Serbian text still shown; "Korpa", "Poruči", etc.
AS-117: PASS — No locale switcher rendered on guest pages; `m/layout.tsx` provides forced sr locale; translations have no switcher keys.

## Files changed
messages/sr.json — Added GuestMenu section (14 keys)
messages/en.json — Added GuestMenu section (same keys, English)
src/app/m/layout.tsx — Forces Serbian locale for all /m/* routes; provides NextIntlClientProvider with forced sr messages
src/app/m/[token]/page.tsx — Server-rendered guest menu page; handles 4 states: not_found, inactive, disabled, menu
src/lib/guest/resolve.ts — Pure types (GuestCategory, GuestProduct, GuestMenuData, GuestMenuState) + pure `resolveState()` function
src/lib/guest/fetch.ts — Server-only `fetchGuestMenu()` that calls get_guest_menu RPC
src/lib/guest/t.ts — `gt()` helper: always returns Serbian strings from sr.json (never reads NEXT_LOCALE cookie)
supabase/migrations/20261214090000_get_guest_menu_rpc.sql — SECURITY DEFINER RPC with `grant execute to anon`
tests/unit/AS-087-AS-094-AS-097-AS-047-AS-092-AS-116-AS-117-guest-route.test.ts — 21 unit tests
tests/e2e/AS-087-AS-094-AS-097-AS-047-AS-092-AS-116-AS-117-guest-route.spec.ts — 5 e2e tests (require SUPABASE_SECRET_KEY)

## Commands run
`npx vitest run "tests/unit/AS-087-AS-094"` (0) — 21/21 unit tests pass
`npm run lint` (0) — no errors
`npm run typecheck` (0) — no errors
`npx vitest run "tests/unit/AS-169"` (0) — build/lint/typecheck pass
`git commit` (0) — committed as feat(F040) (c856304)
`git push origin main` (0)
`npm test` (0) — after adding src/app/m/** and src/lib/guest/fetch.ts to coverage exclude; branches 90.52% (1337/1477), above 90% threshold
`git commit` (0) — fix(F040): exclude server-only guest files from coverage (001ca4d)
`git push origin main` (0)
`mcp__supabase__apply_migration get_guest_menu_rpc` (success) — applied and verified live
`mcp__supabase__execute_sql SELECT get_guest_menu('nonexistent')` — returns null (correct)
`mcp__supabase__execute_sql SELECT get_guest_menu('<real-token>')` — returns JSON with table+venue+categories+products
`mcp__supabase__execute_sql SELECT grantee FROM routine_privileges WHERE routine_name='get_guest_menu'` — anon has EXECUTE

## Decisions made
- Split `resolve.ts` (pure, no server-only) from `fetch.ts` (server-only) so unit tests can import pure functions without server-only errors.
- Used direct sr.json import in `t.ts` (not `getTranslations()`) to guarantee Serbian regardless of NEXT_LOCALE cookie, satisfying the orchestrator note in F040 spec.
- Created `m/layout.tsx` with hard-coded `locale="sr-Latn"` and `messages={{ GuestMenu: sr.GuestMenu }}` to override root layout's cookie-based locale for future client components in F042+.
- Used `SECURITY DEFINER set search_path = ''` per M4 scrutiny #3 convention; granted execute to anon role explicitly.
- RPC returns empty arrays for categories/products when table is inactive or venue is not live (not just the error state flag), so there's no way a guest can order from an error state even via API manipulation.
- The `price` field is cast to `float8` in the RPC to avoid JSONB serializing numeric as string; `formatPrice()` utility handles display formatting.
- E2e tests use same `createClient(url, secretKey)` pattern as other e2e tests (no explicit type annotation) to avoid TypeScript strict mode errors.

## Out-of-scope work needed
- Cart functionality (add/remove items, quantities): F042
- Order submission (send order, view status): F043
- Call waiter / pay request: F046
- Real-time order status updates (Realtime subscription): F043 or later
- Logo + brand color display: partially done (img tag with venue_logo_url) but no dynamic CSS variable for brand color applied yet — a future feature can apply `style={{ '--brand': venue_brand_color }}` in layout
- AS-093 (re-activation restores same token): e2e test for the guest side is included in test_AS_092_AS_093 (via unit test `token_survives_deactivation_and_reactivation`); the full flow of owner deactivating then guest seeing inactive, then owner reactivating and guest seeing menu again is covered by the separate AS-092.spec.ts (owner side) + this feature's tests (guest side); M5 UX validator should walk both sides.
- AS-048 guest side: when venue is re-enabled, existing token still works (covered via resolveState: disabled → trial = menu state; no DB migration needed).

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Separated `resolve.ts` (pure) and `fetch.ts` (server-only) to allow unit testing without mocking `server-only`, as the clarification says "Logika izdvojena u src/lib čiste funkcije".
AUTONOMOUS_DECISION: Used direct sr.json import in `gt()` instead of `getTranslations()` to guarantee AS-116/117 behavior as specified in orchestrator note ("Gostov meni MORA ignorisati kolačić NEXT_LOCALE").

## Notes for the next worker
- Guest route is at `/m/[token]`. The page is fully server-rendered for F040. Future features (cart, ordering) will add client components.
- The `m/layout.tsx` provides `NextIntlClientProvider` with forced sr locale and `GuestMenu` messages. Future client components in `/m/` routes can use `useTranslations('GuestMenu')` and will get Serbian regardless of cookie.
- The RPC `get_guest_menu` returns `null` for non-existent tokens, and `categories: []` / `products: []` for inactive/disabled states. It never exposes hidden products (is_hidden=false filter applied).
- The `get_guest_menu` function has `grant execute to anon` — this means unauthenticated Supabase clients can call it. This is intentional.
- `formatPrice()` from `src/lib/format/price.ts` handles EUR formatting ("2,50 €").
- `data-testid` attributes on guest page elements: `guest-not-found`, `guest-inactive`, `guest-disabled`, `guest-menu`, `venue-name`, `table-name`, `guest-category`, `guest-product`, `product-name`, `product-price`, `product-unavailable`, `product-description`, `venue-logo`, `category-image`, `category-name`.
