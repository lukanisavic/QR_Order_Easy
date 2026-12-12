# F009: Tabele kategorija i proizvoda

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F008

## Assertion IDs covered
- AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.

## Draft scope
- Kategorije: naziv, redosljed, slika
- Proizvodi: naziv, opis, cijena (numeric 10,2), sakriven, nema trenutno
- Indeksi po lokalu

## Files (approximate)
supabase/migrations/*_menu.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
