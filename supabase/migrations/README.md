# Migrations

The file order (sorted by file name) is the source of truth for local Supabase and CI.
The versions recorded in the live database for some older migrations differ from the
file names; this is known and accepted (CI only uses local Supabase).
Never rename migrations to match live versions if that changes the order: base
migrations (venues_profiles, menu, tables_orders) must always sort before the ones
that reference them.

## Live history vs repo files (F124 reconciliation)

Live `supabase_migrations.schema_migrations` records the versions at which each change was applied
through the Supabase MCP (timestamps of the apply moment), while the repo files use ordered synthetic
versions. The SQL is the same; nothing is re-executed and live history is not edited (no `migration repair`).
Mapping of the entries where the counts differ (live entry -> repo file):

| Repo file | Live history entries (version name) |
|---|---|
| `20261231100000_orders_count_received.sql` | `20261222094032 orders_count_received` (empty `select 1`), `20261222094102 orders_count_received_impl`, `20261222094341 orders_count_received_prune_empty` - repo file holds the final, combined result |
| `20261231110000_venues_logo_url_check.sql` | `20261222111246 venues_logo_url_check` (https only), `20261222114050 venues_logo_url_check_allow_http_local` - repo file holds the final version |
| `20261228100000_daily_stats.sql` | `20261221184259 daily_stats`, `20261221184311 daily_stats_trigger_definer` - repo file already has the SECURITY DEFINER triggers |
| `20261231220000_orphan_owner_auth_user.sql` | `20261224092224 orphan_owner_auth_user` (F190; single entry) |
| `20261231230000_auth_throttle_atomic.sql` | `auth_throttle_atomic` (F126; single entry, applied via MCP) |
| base migrations (`venues_profiles`, `venues_profiles_grants`, `menu`, `tables_orders`, `rls_policies`) | applied before MCP history tracking; no live entries |
| `20261231240000_revoked_session_rls.sql` | `revoked_session_rls` (F133; single entry, applied via MCP) |
| `20261231250000_m4_hardening.sql` | `m4_hardening` (F139; single entry, applied via MCP) |
| `20261231260000_m5_minor_fixes.sql` | `20261224143500 m5_minor_fixes` (F155; single entry, applied via the Management API, history row inserted by hand) |
| `20261231270000_stats_rpc_invalid_period.sql` | `20261224162049 stats_rpc_invalid_period` (F178; single entry, applied via MCP) |
| `20261231280000_auth_throttle_purge_test.sql` | `auth_throttle_purge_test` (F193; single entry, applied via MCP) |
| `20261231290000_storage_session_alive.sql` | `storage_session_alive` (F194; single entry, applied via MCP) |
| `20261231300000_test_data_safety.sql` | `test_data_safety` (F195; single entry, applied via MCP) |
| `20261231310000_table_delete_sqlstate.sql` | `20261225110224 table_delete_sqlstate` (F200; single entry, applied via MCP) |
| `20261231320000_category_menu_groups.sql` | `20261225212236 category_menu_groups` (F213; single entry, applied via MCP) |

Rule: when adding a new migration, apply it once with MCP `apply_migration` and keep exactly one repo file;
never re-run the old entries. Fresh databases (local Supabase, CI) are built from the repo files only.
