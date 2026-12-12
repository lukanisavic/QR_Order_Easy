# F016: Preusmjeravanje po ulozi i zaštita stranica

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F015

## Assertion IDs covered
- AS-034: Nakon prijave superadmin dolazi na superadmin panel, vlasnik na panel lokala, a zaposleni na panel osoblja.
- AS-035: Nakon odjave, otvaranje zaštićene stranice preusmjerava na prijavu.
- AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.
- AS-037: Vlasnik i zaposleni ne mogu otvoriti stranice superadmin panela.
- AS-038: Zaposleni ne može otvoriti stranice vlasnika za proizvode, kategorije, stolove i QR, zaposlene, statistiku i podešavanja.

## Draft scope
- Nakon prijave: superadmin → /admin, vlasnik → /panel, zaposleni → /osoblje
- Zaštita layout-a po ulozi + provjera na serveru
- Odjava

## Files (approximate)
src/proxy.ts, src/app/admin/layout.tsx, src/app/panel/layout.tsx, src/app/osoblje/layout.tsx

## Notes for clarification
- MCP at run: none
