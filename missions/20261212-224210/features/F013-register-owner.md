# F013: Registracija vlasnika

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F011, F002, F005

## Assertion IDs covered
- AS-024: Forma za registraciju traži korisničko ime, email, lozinku i naziv lokala, i ništa više.
- AS-025: Registracija sa korisničkim imenom koje već postoji na platformi se odbija sa porukom.
- AS-026: Registracija sa emailom koji već postoji se odbija sa porukom.
- AS-027: Registracija sa lozinkom kraćom od 8 znakova se odbija sa porukom.
- AS-028: Nakon registracije nalog ne traži potvrdu emaila.

## Draft scope
- Forma: korisničko ime, email, lozinka, naziv lokala (zod validacija)
- Server action kreira korisnika bez potvrde emaila i lokal (sa unesenim nazivom) sa statusom „na čekanju“
- Poruke za zauzeto ime/email i kratku lozinku

## Files (approximate)
src/app/(auth)/registracija/*, src/lib/auth/*

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
