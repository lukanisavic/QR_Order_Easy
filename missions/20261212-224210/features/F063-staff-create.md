# F063: Vlasnik dodaje zaposlenog

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F027, F015

## Assertion IDs covered
- AS-143: Vlasnik može dodati zaposlenog unosom samo korisničkog imena i lozinke, bez emaila.
- AS-144: Korisničko ime zaposlenog mora biti jedinstveno na cijeloj platformi; zauzeto ime se odbija sa porukom.
- AS-033: Zaposleni se prijavljuje korisničkim imenom i lozinkom koje je kreirao vlasnik.

## Draft scope
- Forma: korisničko ime + lozinka
- Server kreira nalog sa internom adresom (bez emaila) i ulogom zaposleni
- Provjera jedinstvenosti imena na cijeloj platformi

## Files (approximate)
src/app/panel/zaposleni/*, src/lib/auth/staff.ts

## Notes for clarification
- MCP at run: none
