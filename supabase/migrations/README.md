# Migrations

The file order (sorted by file name) is the source of truth for local Supabase and CI.
The versions recorded in the live database for some older migrations differ from the
file names; this is known and accepted (CI only uses local Supabase).
Never rename migrations to match live versions if that changes the order: base
migrations (venues_profiles, menu, tables_orders) must always sort before the ones
that reference them.
