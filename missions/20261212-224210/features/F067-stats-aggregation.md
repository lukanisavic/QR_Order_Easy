# F067: Dnevna statistika koja ostaje zauvijek

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 45 minutes
**Depends on:** F050

## Assertion IDs covered
- AS-142: Statistika ostaje dostupna i nakon brisanja detalja starih porudžbina.
- AS-153: Statistika se može pregledati sedmično i mjesečno, uključujući periode starije od 7 dana.

## Draft scope
- Tabela dnevne statistike po lokalu i proizvodu (broj porudžbina, količine, zbir vremena posluženja)
- Ažuriranje kada porudžbina pređe u Posluženo / Odbijeno
- Sedmični i mjesečni zbirovi iz dnevnih

## Files (approximate)
supabase/migrations/*_stats.sql, src/lib/stats/*

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
