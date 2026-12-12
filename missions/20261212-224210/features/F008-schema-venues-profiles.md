# F008: Tabele lokala i korisničkih profila

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F004

## Assertion IDs covered
- AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.

## Draft scope
- Tabela lokala: naziv, status (na čekanju/proba/aktivan/isključen/odbijen), proba do, logo, boja
- Tabela profila: uloga (superadmin/vlasnik/zaposleni), korisničko ime (jedinstveno), lokal
- Migracija u supabase/migrations

## Files (approximate)
supabase/migrations/*_venues_profiles.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
