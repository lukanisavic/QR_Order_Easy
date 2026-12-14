# F143: Reorder RPC — redosljed migracija i pravi test na bazi (dopuna F141)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F141
**Follow-up of:** F141 (orkestrator, pregled handoffa F141; izvorno M4-scrutiny.md 2. prolaz follow-up #2)

## Assertion IDs covered
- AS-066

## Problem (orkestrator, 2026-12-14)
1. Fajl `supabase/migrations/20261214100000_reorder_categories_rpc.sql` (F137) ima verziju koja se NE poklapa sa živom bazom (živa: 20261214071119), i sortira se POSLIJE nove `20261214081452_reorder_categories_validation.sql`. Lokalni Supabase u CI-ju primjenjuje fajlove po imenu, pa stara funkcija bez provjera pregazi novu. Preimenovati F137 fajl u `20261214071119_reorder_categories_rpc.sql` (sadržaj nepromijenjen) i provjeriti `list_migrations` (Supabase MCP) da se sve verzije iz repoa poklapaju sa živom bazom; isto provjeriti za ostale fajlove u supabase/migrations i ispraviti neslaganja preimenovanjem.
2. F141 test samo čita SQL tekst. Projekat već ima live testove (npr. tests/unit/AS-086-table-token-immutable-live.test.ts, AS-068-storage-venue-live.test.ts) — napisati `tests/unit/AS-066-reorder-rpc-live.test.ts` po istom obrascu: pravi vlasnik (JWT, RLS važi) poziva `reorder_categories` sa djelimičnom listom, duplikatom, id-jem tuđeg lokala, tuđim venue_id — sve odbijeno i redosljed nepromijenjen; ispravna lista prolazi; drugi vlasnik ne može promijeniti tuđi redosljed. Test mora pasti na staroj (F137) verziji funkcije.
3. Pokrenuti e2e za AS-066 lokalno.

## Clarified implementation
Naslijeđeno od F029 (features/F029-*.md i clarifications/F029-clarification.md).

## Definition of done
Live test iz tačke 2 prolazi i dokazano pada na F137 verziji funkcije (opisati u handoffu kako). Verzije migracija u repou = žive. lint, typecheck, test (≥90%), build prolaze. e2e AS-066 lokalno prolazi. GitHub Actions run na HEAD-u zelen za OBA joba (verify i e2e).
