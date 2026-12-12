# F030: Upload slike kategorije

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F028

## Assertion IDs covered
- AS-067: Vlasnik može postaviti sliku kategorije uploadom JPG, PNG ili WebP datoteke do 5 MB.
- AS-069: Upload slike veće od 5 MB ili nepodržanog formata se odbija sa porukom.

## Draft scope
- Supabase Storage bucket za slike lokala (pravila po lokalu)
- Provjera formata (JPG/PNG/WebP) i veličine (≤5 MB)
- Pregled slike prije snimanja

## Files (approximate)
src/components/panel/image-upload.tsx, supabase/migrations/*_storage.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
