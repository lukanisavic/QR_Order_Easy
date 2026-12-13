# Handoff: F016 — Preusmjeravanje po ulozi i zaštita stranica

## Status
COMPLETE

## Assertions covered
AS-034: PASS — unit (akcija prijave: superadmin→/admin, owner→/panel, staff→/osoblje, pending→/na-cekanju), živi test sa pravim korisnicima, Playwright tok (desktop-chromium)
AS-035: PASS — logout akcija (signOut + /prijava), nakon odjave layouti i živa sesija vode na /prijava; Playwright
AS-036: PASS — neprijavljen na /admin, /panel, /osoblje → /prijava (layout unit, živi test, Playwright; proxy iz F107 ostaje prvi sloj)
AS-037: PASS — owner → /panel, staff → /osoblje kad otvore /admin (unit, živo, Playwright)
AS-038: PASS — staff na /panel i /panel/{proizvodi,kategorije,stolovi,zaposleni,statistika,podesavanja} → /osoblje (unit, živo, Playwright)

## Files changed
src/lib/auth/roles.ts (nov: homeFor, guardRedirect, afterLoginPath, areaOfPath)
src/lib/auth/logout.ts (nov: zajednička akcija odjave → /prijava)
src/lib/auth/venue-access.server.ts (requireRole, getVenueAccess prima opcioni klijent)
src/app/(auth)/prijava/actions.ts (redirect po ulozi)
src/app/admin/{layout,page}.tsx, src/app/panel/{layout,page}.tsx, src/app/osoblje/{layout,page}.tsx
src/app/panel/{proizvodi,kategorije,stolovi,zaposleni,statistika,podesavanja}/page.tsx (prazni placeholderi radi testa AS-038)
messages/sr.json, messages/en.json (ključ Areas)
vitest.config.mts (fileParallelism: false)
tests/unit/AS-034-roles.test.ts, AS-034-roles-live.test.ts, AS-034-area-pages.test.tsx, AS-035-logout-layouts.test.tsx, AS-030-login-action.test.ts (dopunjen)
tests/e2e/AS-034.spec.ts

## Commands run
`npm test` (0) — 32 fajla, 177 testova; pokrivenost linije 96%, funkcije 95%, grane 93%
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-034.spec.ts --project=desktop-chromium` (0)
Supabase Management API GET/PATCH /config/auth (200)

## Decisions made
- Panel (/panel) je samo za vlasnika; superadmin tamo biva poslan na /admin (prema nalogu: tuđe područje → vlastita početna).
- Layouti pozivaju requireRole(area) (autoritativno); proxy ostaje prvi sloj.
- `next` poštuje se samo ako je u području uloge; pending/rejected/disabled uvijek na /na-cekanju. Podrazumijevani /panel iz safeNext za staff/superadmin pada na njihovu početnu.
- getVenueAccess(client) prima klijenta koji se upravo prijavio, da ne zavisi od čitanja kolačića u istom zahtjevu.
- logout() novi, zajednički (→ /prijava); stari logoutAction na /na-cekanju ostavljen (vodi na /), da se ne mijenja F014.
- Flake: vitest fileParallelism=false (asercije nisu mijenjane); trajanje ~1m50s.
- Supabase Auth: site_url postavljen na https://qr-order-easy.vercel.app (bio localhost), uri_allow_list = https://qr-order-easy.vercel.app/** i http://localhost:3000/**. Verifikovano GET-om poslije PATCH-a.
- Podstranice /panel/* su prazni placeholderi; prave rute iz F017+ ih mogu zamijeniti (imena na srpskom pretpostavljena).

## Out-of-scope work needed
- Stvarni shell/navigacija panela (F020/F027/F054); dugme odjave je za sada na placeholder stranicama.
- Ako F017+ koristi druge nazive ruta za proizvode/stolove i sl., layout /panel ih ionako pokriva.
- Zaposleni sa lokalom koji nije aktivan idu na /na-cekanju (isti ekran kao vlasnik) — tekst ekrana je vlasnički.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Superadmin ne smije u /panel (preusmjeren na /admin), jer nalog traži da svako vidi samo svoje područje.
AUTONOMOUS_DECISION: Production URL uzet kao https://qr-order-easy.vercel.app iz mission fajlova.

## Notes for the next worker
- Manuelna provjera (3 koraka, izvršeno kroz Playwright na lokalnom dev serveru): 1) /panel bez prijave → /prijava; 2) prijava vlasnika → /panel, pa /admin → vraća na /panel; 3) Odjavi se → /admin vodi na /prijava; zaposleni nakon prijave na /osoblje, /panel/stolovi → /osoblje.
- Pokrivenost i izlaz testova: vidi komande iznad. Screenshot nije snimljen (placeholder ekrani).
- Supabase MCP nije korišten; Management API korišten samo za auth config (bez ispisa tajni).
