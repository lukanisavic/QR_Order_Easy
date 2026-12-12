# F014: Ekran „Čeka se odobrenje“

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 15 minutes
**Depends on:** F013

## Assertion IDs covered
- AS-029: Novoregistrovani vlasnik nakon prijave vidi ekran „Čeka se odobrenje“ i nema pristup panelu lokala.
- AS-045: Superadmin može odbiti zahtjev na čekanju; odbijeni vlasnik se ne može prijaviti u panel.

## Draft scope
- Vlasnik lokala na čekanju vidi samo ovaj ekran
- Odbijeni vlasnik vidi poruku da zahtjev nije odobren

## Files (approximate)
src/app/(auth)/na-cekanju/page.tsx

## Notes for clarification
- MCP at run: none
