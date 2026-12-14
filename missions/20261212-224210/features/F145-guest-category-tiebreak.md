# F145: Gost i vlasnik vide isti redosljed kategorija (tie-breaker)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 20 minutes
**Depends on:** F042
**Follow-up of:** F042 (orkestrator; napomena iz F040 nije urađena — radnik je pogrešno naveo da F137 ne postoji)

## Assertion IDs covered
- AS-066

## Problem (orkestrator, 2026-12-15)
Vlasnički panel i admin editor sortiraju kategorije `position, created_at, id` (npr. src/components/admin/venue-menu-section.tsx:38; F137 RPC reorder_categories). `public.get_guest_menu` (migracija 20261214090000) sortira `c.position, c.name`. Kad dvije kategorije imaju isti position, gost i vlasnik vide različit redosljed.

## Rješenje (odluka orkestratora)
- NOVA migracija (ime sortira poslije svih postojećih; ne preimenovati postojeće) koja `create or replace` `get_guest_menu` sa `order by c.position, c.created_at, c.id` za kategorije; zadržati security definer, search_path='', anon EXECUTE i sve ostale filtere nepromijenjene. Primijeniti na živu bazu preko Supabase MCP.
- Isti tie-breaker koristiti svuda u vlasničkom panelu gdje se kategorije listaju (provjeriti src/app/panel/** i src/components/**).
- Test (live ili lokalni stek u CI): dvije kategorije sa ISTIM position, imenima čiji abecedni redosljed je suprotan redosljedu created_at → gost (/m/[token] ili RPC kao anon) i panel daju isti redosljed. Test mora pasti na staroj verziji funkcije.

## Clarified implementation
Naslijeđeno od F042 (clarifications/F042-clarification.md) i F029.

## Definition of done
lint, typecheck, npm test (≥90%, bez novih isključenja iz coverage), build prolaze. Funkcija na živoj bazi potvrđena (pg_get_functiondef sadrži created_at). GitHub Actions run na HEAD-u zelen za OBA joba; pollati najviše jednom u 3 minute, na 403 rate limit sačekati reset.
