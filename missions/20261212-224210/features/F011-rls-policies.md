# F011: RLS pravila za sve tabele

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F010

## Assertion IDs covered
- AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
- AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
- AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
- AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
- AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## Draft scope
- Svaki lokal čita i mijenja samo svoje redove
- Zaposleni smije mijenjati samo polje „nema trenutno“ na proizvodu
- Gost (anonimno) čita samo javni meni aktivnih lokala; upis porudžbina ide preko serverske funkcije
- Superadmin vidi sve

## Files (approximate)
supabase/migrations/*_rls.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
