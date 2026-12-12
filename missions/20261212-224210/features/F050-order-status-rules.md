# F050: Pravila promjene statusa na serveru

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F010

## Assertion IDs covered
- AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
- AS-061: Gost ne može direktno promijeniti status porudžbine.
- AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.

## Draft scope
- Dozvoljeni prelazi: Na čekanju → Primljeno/Odbijeno; Primljeno → U pripremi → Spremno → Posluženo
- Odbijanje traži razlog
- Bilježenje vremena svakog statusa i korisnika
- Samo osoblje/vlasnik tog lokala

## Files (approximate)
src/lib/orders/status.ts, supabase/migrations/*_order_status.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
