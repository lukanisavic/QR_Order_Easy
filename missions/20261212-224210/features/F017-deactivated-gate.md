# F017: Blokada za isključene lokale

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 15 minutes
**Depends on:** F016

## Assertion IDs covered
- AS-039: Vlasnik ili zaposleni isključenog lokala nakon prijave vidi poruku da je pristup isključen i ne može koristiti panel.

## Draft scope
- Vlasnik/zaposleni isključenog lokala vidi poruku „Pristup je isključen“
- Server odbija sve akcije panela za isključen lokal

## Files (approximate)
src/app/iskljucen/page.tsx, src/lib/auth/guards.ts

## Notes for clarification
- MCP at run: none
