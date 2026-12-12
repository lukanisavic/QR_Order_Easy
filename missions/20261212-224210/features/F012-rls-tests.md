# F012: Automatski testovi izolacije podataka

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F011

## Assertion IDs covered
- AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
- AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
- AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
- AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.
- AS-061: Gost ne može direktno promijeniti status porudžbine.
- AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
- AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## Draft scope
- Test sa dva lokala i nalozima vlasnika/zaposlenog
- Pokušaji čitanja i izmjene tuđih podataka moraju pasti
- Gost ne može čitati tuđe porudžbine ni mijenjati status

## Files (approximate)
tests/integration/rls.test.ts

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
