# F010: Tabele stolova, porudžbina i poziva

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F009

## Assertion IDs covered
- AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
- AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.

## Draft scope
- Stolovi: naziv, broj, token (jedinstven, stabilan), aktivan
- Porudžbine: sto, token uređaja gosta, status, razlog odbijanja, ko je prihvatio/poslužio, vremena po statusu
- Stavke porudžbine sa kopijom naziva i cijene u trenutku slanja
- Zahtjevi gosta: poziv konobara / plaćanje kartica / keš, riješen

## Files (approximate)
supabase/migrations/*_tables_orders.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
