# F046: Slanje porudžbine (serverska provjera)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F045, F011

## Assertion IDs covered
- AS-108: Gost ne može poslati praznu korpu.
- AS-109: Nakon slanja porudžbine gost vidi potvrdu, a korpa se prazni.
- AS-118: Meni ne nudi plaćanje u aplikaciji.
- AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.
- AS-121: Cijene u porudžbini računa server iz baze; izmijenjena cijena poslata sa uređaja gosta se ne prihvata.
- AS-077: Promjena cijene proizvoda ne mijenja cijenu na već poslatim porudžbinama.
- AS-078: Brisanje proizvoda ne mijenja stavke već poslatih porudžbina (naziv i cijena ostaju).

## Draft scope
- Serverska funkcija prima samo id proizvoda, količine i napomene
- Cijene i nazivi se kopiraju iz baze u stavke
- Odbija praznu korpu, nedostupne proizvode, neaktivan sto i isključen lokal
- Bez ikakvog plaćanja

## Files (approximate)
src/app/m/[token]/actions.ts, supabase/migrations/*_submit_order.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
