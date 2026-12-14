# F138: Upload slike koji radi i na Vercelu (limit 4,5 MB)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F137
**Follow-up of:** F134 (orkestrator, provjera nakon F134)

## Assertion IDs covered
- AS-067
- AS-069

## Problem
F134 je podigao limit Server Action tijela na 6 MB, ali Vercel funkcije podrazumijevano odbijaju tijelo zahtjeva veće od 4,5 MB (413 FUNCTION_PAYLOAD_TOO_LARGE). Izvori: https://vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE , https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions (provjereno 2026-12-13). U produkciji bi slike 4,5–5 MB padale.

## Odluka orkestratora
Slika ne smije prolaziti kroz Vercel funkciju. Rješenje:
1. U browseru prije slanja smanjiti/kompresovati sliku (npr. najduža strana ~1600 px, WebP), što ujedno ubrzava gostov meni.
2. Upload direktno iz browsera u Supabase Storage (bucket `venue-images`, folder `<venue_id>/`) — postojeće storage politike (owner + venue_is_live) već štite pisanje. Server action prima samo putanju/URL i provjerava da je u folderu tog lokala prije upisa u `categories.image_url`.
3. Provjera tipa/veličine ostaje i na klijentu i u storage bucketu (limit 5 MB, dozvoljeni tipovi), i server provjerava objekat (metadata/veličina/tip) prije upisa.
Ne koristiti `VERCEL_SUPPORT_LARGE_REQUEST_BODY` (beta, traži 4 GB memorije).
Primijeniti isto i na superadmin editor ako ima upload (F124 stavka).

## Clarified implementation
Naslijeđeno od F030.

## Definition of done
e2e: upload ~4,9 MB slike uspijeva, a zahtjev ka Next.js serveru pri uploadu je < 1 MB (provjeriti u Playwright mrežnim zahtjevima); ~5,1 MB i ne-slika dobijaju srpsku poruku; vlasnik isključenog lokala ne može upload. Postojeći AS-067/068/069 testovi prolaze. lint, typecheck, test (≥90%), build; CI zelen za oba joba.
