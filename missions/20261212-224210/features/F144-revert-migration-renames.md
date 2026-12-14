# F144: Vratiti imena migracija (CI ne može da napravi bazu poslije F143)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 20 minutes
**Depends on:** F143
**Follow-up of:** F143 (orkestrator; CI run 49247559672 — oba joba pala na koraku „Start local Supabase (applies supabase/migrations)“)

## Assertion IDs covered
- AS-066

## Problem (orkestrator, 2026-12-14)
F143 je preimenovao 8 starih migracija na verzije iz žive baze. Žive verzije ne prate logički redosljed (osnovne migracije 20261213090000_venues_profiles, 20261213100000_menu, 20261213110000_tables_orders, 20261213120000_rls_policies nemaju zapis u živoj bazi), pa sada npr. `20261213082053_rls_venue_status.sql` ide PRIJE `20261213090000_venues_profiles.sql` koja pravi tabele → lokalni Supabase pada.

## Rješenje (odluka orkestratora)
Vratiti ovih 8 fajlova na ORIGINALNA imena (sadržaj nepromijenjen, `git mv`):
- 20261213082053_rls_venue_status.sql → 20261213130000_rls_venue_status.sql
- 20261213083406_profiles_update_venue_check.sql → 20261213140000_profiles_update_venue_check.sql
- 20261213104248_profiles_select_venue_live.sql → 20261213150000_profiles_select_venue_live.sql
- 20261213105548_auth_throttle.sql → 20261213160000_auth_throttle.sql
- 20261213160014_revoke_user_sessions.sql → 20261213170000_revoke_user_sessions.sql
- 20261213173153_storage_venue_images.sql → 20261213180000_storage_venue_images.sql
- 20261213175942_storage_venue_images_live.sql → 20261213190000_storage_venue_images_live.sql
- 20261213220238_table_delete_guard.sql → 20261213200000_table_delete_guard.sql
ZADRŽATI `20261214071119_reorder_categories_rpc.sql` (mora ići prije 20261214081452_reorder_categories_validation.sql) i `20261213230927_table_token_immutable.sql`.
NE dirati živu bazu (schema_migrations ostaje kakva jeste; neslaganje verzija za stare fajlove je poznato i prihvaćeno — CI koristi samo lokalni Supabase).
Dodati kratku napomenu u supabase/migrations/README.md (ili postojeću dokumentaciju): redosljed fajlova je izvor istine za lokalni/CI; žive verzije starih migracija se razlikuju; nikad ne preimenovati migracije prema živim verzijama ako to mijenja redosljed. Dodati unit test koji provjerava da se migracije koje kreiraju venues/profiles/categories/tables sortiraju prije svih koje ih referenciraju (bar: venues_profiles prije rls_venue_status, menu prije reorder_categories_rpc, rpc prije validation).

## Clarified implementation
Naslijeđeno od F029.

## Definition of done
Lokalno `npx supabase db reset` (ili ekvivalent koji primjenjuje sve migracije na lokalni Supabase, ako Docker radi) prolazi; ako Docker nije dostupan, to navesti. lint, typecheck, test, build prolaze. GitHub Actions run na HEAD-u zelen za OBA joba (verify, e2e) — API je rate-limited (60/h): pollati najviše jednom u 2 min i čekati; ne prijaviti CI kao provjeren bez viđenih oba uspjeha. Ako verify padne na tests/unit/AS-092-qr-deactivate.test.tsx (prijavljeno u F143 kao postojeći pad), popraviti test/komponentu u ovom zadatku.
