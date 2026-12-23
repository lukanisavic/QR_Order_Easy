# F190: registerOwner čišćenje siročadi + regenerisani DB tipovi + strani redovi u fixture-ima (F124 FU 1, 8)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F189
**Tag:** [CLARIFIED-AUTO] (follow-up F124 PARTIAL; nasljeđuje F124 i roditeljske clarification-e)

## Assertion IDs covered
- AS-035, AS-024

## Scope (iz handoffs/F124-handoff.md, Out-of-scope)
1. registerOwner "next attempt cleans orphan" (needs a new migration, an `orphan_auth_user_id`-like RPC for non-staff emails, applied via MCP apply_migration) - only retry+Sentry done.
8. Foreign rows in fixture venues (Sto 1 / Coca Cola) investigation; regenerate database.types.ts RPC types.

## Definition of done
- Nova migracija preko Supabase MCP apply_migration (jedan unos), rolled-back dokaz, samo service_role execute; database.types.ts regenerisan (Supabase MCP generate_typescript_types) i tsc čist; puni suite + CI zeleni.
