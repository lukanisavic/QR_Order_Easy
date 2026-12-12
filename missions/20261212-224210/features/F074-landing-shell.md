# F074: Landing: raspored, navigacija, jezik

**Milestone:** M8 — Landing stranica
**Estimated worker time:** 30 minutes
**Depends on:** F005, F002

## Assertion IDs covered
- AS-001: Početna stranica `/` prikazuje naziv „QR Order Easy“ i dugme za registraciju u prvom ekranu.
- AS-002: Landing stranica se podrazumijevano prikazuje na srpskom jeziku.
- AS-003: Klik na dugme za jezik prebacuje sav tekst landing stranice na engleski.
- AS-004: Izabrani jezik landing stranice ostaje isti nakon ponovnog učitavanja stranice.
- AS-023: Navigacija landing stranice sadrži linkove „Prijava“ i „Registracija“.
- AS-020: Landing stranica koristi tamnu temu sa narandžastom kao glavnom bojom.

## Draft scope
- Hero sa nazivom i dugmetom za registraciju
- Navigacija: Prijava, Registracija, prekidač SR/EN
- Tamna narandžasta tema

## Files (approximate)
src/app/(marketing)/page.tsx, src/components/landing/*

## Notes for clarification
- MCP at run: none
