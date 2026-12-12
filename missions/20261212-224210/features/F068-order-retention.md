# F068: Automatsko brisanje porudžbina starijih od 7 dana

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 15 minutes
**Depends on:** F067

## Assertion IDs covered
- AS-141: Detalji porudžbina starijih od 7 dana se automatski brišu.

## Draft scope
- pg_cron posao jednom dnevno
- Statistika ostaje netaknuta

## Files (approximate)
supabase/migrations/*_retention_cron.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
