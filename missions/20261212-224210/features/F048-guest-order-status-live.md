# F048: Status porudžbine uživo za gosta

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F047

## Assertion IDs covered
- AS-111: Gost vidi status svake svoje porudžbine kako se mijenja, bez osvježavanja stranice.
- AS-112: Kada osoblje odbije porudžbinu, gost vidi status „Odbijeno“ i razlog odbijanja.

## Draft scope
- Supabase Realtime pretplata (ili kratko osvježavanje) za porudžbine uređaja
- Prikaz statusa i razloga odbijanja

## Files (approximate)
src/components/guest/my-orders.tsx

## Notes for clarification
- MCP at run: none
