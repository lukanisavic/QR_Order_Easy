# Handoff: F137 — Redosljed kategorija u jednoj transakciji i svjež broj proizvoda

## Status
COMPLETE

## Assertions covered
AS-066: PASS — reorder je jedan atomski RPC poziv (SECURITY INVOKER); 0/djelimično promijenjenih redova nije uspjeh; tie-breaker (position, created_at, id) u svim listama; unit testovi + provjera na živoj bazi preko MCP
AS-181: PASS — dijalog brisanja čita svjež broj proizvoda pri otvaranju (potvrda onemogućena dok se učitava, fallback na broj iz reda); mislabeled test_AS_181_* testovi za čišćenje slika preimenovani u test_AS_065_image_cleanup_*

## Files changed
supabase/migrations/20261214100000_reorder_categories_rpc.sql
src/lib/menu/categories.ts
src/lib/supabase/database.types.ts
src/app/panel/kategorije/actions.ts
src/app/admin/lokali/[id]/meni/actions.ts
src/components/panel/categories-manager.tsx
src/components/panel/categories-section.tsx
src/components/panel/products-section.tsx
src/components/admin/venue-menu-section.tsx
tests/unit/AS-066-categories-reorder-logic.test.ts
tests/unit/AS-063-categories-action.test.ts
tests/unit/AS-063-categories-manager.test.tsx
tests/unit/AS-063-categories-section.test.tsx
tests/unit/AS-063-categories-logic.test.ts
tests/unit/AS-070-products-section.test.tsx
tests/unit/AS-054-menu-section.test.tsx

## Commands run
`mcp__supabase__apply_migration reorder_categories_rpc` (ok)
`mcp__supabase__execute_sql` (DO blok: reorder 3 kategorije vratio n=3, redosljed C1,A2,B3; rollback kroz RAISE) (ok)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0)

## Decisions made
- RPC `public.reorder_categories(p_venue_id, p_ids)` je SECURITY INVOKER pa RLS pozivaoca ostaje (vlasnik svog lokala / superadmin); jedan UPDATE ... FROM unnest WITH ORDINALITY je atomski; vraća broj redova, a logika vraća notFound ako count != ids.length.
- Tie-breaker `.order("created_at").order("id")` dodat u sve liste kategorija/proizvoda koje se prikazuju (panel i admin); nextPosition upiti (max) nisu mijenjani.
- Svjež broj: nova server akcija `categoryProductCountAction` (owner) i `adminCategoryProductCountAction` (superadmin) rade count(head) i vraćaju null pri grešci; `productCount` je opcioni u `CategoryActions`.
- Migracija primijenjena preko Supabase MCP i commitovana u repo.
- Image-cleanup testovi su pod AS-065 (brisanje kategorije); AS-181 je samo dijalog sa brojem.

## Out-of-scope work needed
- Gost-strana (meni za goste) još ne postoji u repou; kad se doda, mora koristiti isti poredak position, created_at, id.
- Nije dodat zasebni real-DB integracioni test u CI (provjera RPC je rađena ručno preko MCP); e2e AS-066 postoji i nije mijenjan.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Mislabeled testove za čišćenje slika preimenovao u test_AS_065_image_cleanup_* jer pripadaju brisanju kategorije (AS-065), ne dijalogu (AS-181).

## Notes for the next worker
- Mockovi Supabase upita u unit testovima moraju podržavati lančane `.order().order()` (thenable).
- Paralelno pokretanje dva `npm test` puca na coverage direktoriju; pokretati sekvencijalno.
- e2e i GitHub Actions provjera nisu pokrenuti u ovom workeru.
