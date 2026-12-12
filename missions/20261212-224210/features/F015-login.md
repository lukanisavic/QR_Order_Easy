# F015: Prijava korisničkim imenom ili emailom

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F013

## Assertion IDs covered
- AS-030: Korisnik se može prijaviti korisničkim imenom i lozinkom.
- AS-031: Vlasnik i superadmin se mogu prijaviti emailom i lozinkom.
- AS-032: Prijava sa pogrešnim podacima prikazuje istu opštu poruku greške bez obzira da li korisnik postoji.

## Draft scope
- Jedno polje „Korisničko ime ili email“ + lozinka
- Server pronalazi email po korisničkom imenu (i za zaposlene sa internom adresom)
- Ista opšta poruka za svaku grešku

## Files (approximate)
src/app/(auth)/prijava/*, src/lib/auth/login.ts

## Notes for clarification
- MCP at run: none
