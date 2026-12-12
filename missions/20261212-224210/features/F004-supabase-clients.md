# F004: Supabase klijenti i proxy za sesiju

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.

## Draft scope
- @supabase/supabase-js + @supabase/ssr: browser, server i admin (secret key) klijent
- proxy.ts osvježava sesiju i štiti /admin, /panel, /osoblje
- Supabase CLI kao dev zavisnost, supabase/ folder za migracije
- .env.example sa novim ključevima (publishable/secret)

## Files (approximate)
src/lib/supabase/*, src/proxy.ts, supabase/config.toml, .env.example

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
