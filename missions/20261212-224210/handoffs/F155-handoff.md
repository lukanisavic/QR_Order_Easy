# Handoff: F155 — Sitne M5 popravke (M5 scr. FU-8)

## Status
COMPLETE

## Assertions covered
AS-060: PASS — strožiji test: kontrolni slučaj (servisni ključ vidi red) + anon upit mora završiti greškom 42501 sa data=null (ne `data ?? []`)
AS-070: PASS — nestabilan toast test stabilizovan (duži rokovi, čekanje na stvarni ishod svakog poziva); prošao u 3 uzastopna lokalna pokretanja i u punom suite-u
AS-098: PASS — pokvaren logo se uklanja (ostaje naziv i traka boje); kategorija bez slike nema sivu traku
AS-111: PASS — poll koji ne uspijeva zadržava poslednje podatke i prikazuje napomenu „status možda zastario“; nestaje poslije oporavka
AS-113: PASS — get_device_orders zadržava porudžbine obrisanih stolova (naziv iz snimka orders.table_name); živi test
AS-116: PASS — html lang i 404 na /m/* su srpski i sa engleskim kolačićem; oznaka toast oblasti na srpskom; e2e provjera svih en.json tekstova koji se razlikuju od srpskih

## Files changed
messages/en.json
messages/sr.json
scripts/check-prerender-warnings.mjs
src/app/layout.tsx
src/app/m/[token]/actions.ts
src/app/m/[token]/page.tsx
src/components/guest/cart/guest-menu-cart.tsx
src/components/guest/category-card-image.tsx
src/components/guest/category-grid.tsx
src/components/guest/header.tsx
src/components/guest/logo-image.tsx
src/components/guest/my-orders.tsx
src/components/staff/order-actions.tsx
src/i18n/config.ts
src/i18n/request.ts
src/lib/guest/categories.ts
src/lib/guest/order.ts
src/lib/orders/status.ts
src/lib/staff/order-actions.ts
src/lib/staff/products-query.ts
src/lib/staff/products.ts
src/proxy.ts
supabase/migrations/20261231260000_m5_minor_fixes.sql
supabase/migrations/README.md
tests/e2e/AS-087-AS-094-AS-097-AS-047-AS-092-AS-116-AS-117-guest-route.spec.ts
tests/e2e/AS-105-AS-106-guest-cart-notes.spec.ts
tests/unit/AS-002-i18n.test.tsx
tests/unit/AS-060-rls-isolation.test.ts
tests/unit/AS-070-products-manager.test.tsx
tests/unit/AS-087-AS-094-fetch-and-page-rpc.test.tsx
tests/unit/AS-098-AS-099-F155-image-fallback.test.tsx
tests/unit/AS-099-AS-101-category-grid.test.tsx
tests/unit/AS-105-AS-106-cart-notes.test.tsx
tests/unit/AS-111-F155-stale-status-hint.test.tsx
tests/unit/AS-113-AS-130-AS-066-F155-live.test.ts
tests/unit/AS-116-F155-guest-route-locale.test.ts
tests/unit/AS-130-F155-visible-reason.test.ts
tests/unit/AS-162-panel-language.test.tsx
tests/unit/AS-174-F167-note-schema.test.ts

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (celo: 10 pada u AS-002-i18n/AS-162 zbog novog mocka headers(); ispravljeno, ta dva fajla zatim 30/30; ostalih 1877 prošlo)
`npx playwright test tests/e2e/AS-087-...-guest-route.spec.ts --project=desktop-chromium` (0, 7/7)
`node scripts/check-prerender-warnings.mjs` (0, "No prerender warnings", uključuje /m/* rute)
Migracija primijenjena preko Management API-ja (rezervni put iz mcp-registry.md) + red u schema_migrations (20261224143500 m5_minor_fixes); provjera funkcija SQL upitom; baza poslije testova: 1 lokal (Caffe Bar Demo), 3 korisnika, 0 porudžbina
CI: run 51611951653 na 156f388 — conclusion success (verify i e2e).

## Decisions made
- html lang/404 na srpskom: proxy postavlja zaglavlje `x-guest-route` samo za /m i /m/* (klijentska vrijednost se briše), a i18n/request.ts tada uvijek bira srpski. Tako i html lang (sr-Latn), 404 i oznaka toast oblasti (novi ključ Toaster.notifications) prate gostov jezik bez diranja root layouta.
- Pokvareni logo/slika kategorije: mali klijentski omotači (LogoImage, CategoryCardImage) sa onError; kategorija bez slike ili pokvarena slika = bez trake (kartica samo sa nazivom); sivi `category-image-placeholder` je uklonjen.
- Stale hint: tihi poll koji ne uspijeva (greška ili izuzetak) postavlja `stale` na stanju liste; prvi uspješan poll ga briše.
- get_device_orders: left join na tables + coalesce(t.name, o.table_name) (snimak naziva već postoji u orders.table_name, migracija table_delete_guard).
- Redosljed proizvoda: gost RPC sada `position, created_at, id` — isto kao vlasnički paneli (i kao F145 za kategorije); osoblje (products.ts) dobilo created_at u upitu i isti tie-break.
- Razlog odbijanja: nova SQL funkcija private.has_visible_char (isti spisak nevidljivih znakova kao `hasVisibleChar` u status.ts) u set_order_status i orders_status_flow; forma/zod koriste hasVisibleChar, dugme Odbij je onemogućeno bez vidljivog znaka.
- FU-A: private.trim_note (razmaci, tab, novi red, NBSP, nulte širine) koristi submit_order za dužinu i upis; isti trim u aplikaciji (`trimNote` u noteSchema), pa akcija šalje već skraćenu napomenu a prazna se izostavlja. Ukinut HTML maxLength na napomeni stavke (UTF-16); granicu drži normalizeNote po tačkama koda, brojač koristi Array.from.
- Suspense + connection() na /m/[token] (i generateMetadata) uklanja Next poruku „uncached data during prerendering“; /m rute dodate u scripts/check-prerender-warnings.mjs.
- Provjereno preko Supabase API puta (ne MCP): funkcije private.trim_note / has_visible_char vraćaju očekivano za U+200E, U+00AD, U+2800, U+3164, NBSP+novi red.

## Out-of-scope work needed
- Stavka o istoriji browsera (category-grid) je preuzeta u F162 (već COMPLETE); ovdje nije rađena.
- Reject reason dužina u formi/akciji se i dalje mjeri `.length` (UTF-16) a baza `char_length`; emoji u razlogu dužeg od 150 emojija može proći klijent a pasti u bazi. Nije u opsegu F155; mogući sitni follow-up (AS-130).
- Nijedan novi blokirajući nalaz.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Redosljed proizvoda poravnat na `position, created_at, id` (kao vlasnički paneli i F145), a ne na `position, name`, jer su paneli već tako sortirani i kategorije koriste isti tie-break.
AUTONOMOUS_DECISION: Supabase migracija primijenjena preko Management API-ja (rezervni put) i ručno upisana u schema_migrations jer worker nema MCP apply_migration.
AUTONOMOUS_DECISION: Nestabilan AS-070 test stabilizovan duljim rokovima i čekanjem stvarnog ishoda umjesto promjene komponente (komponenta radi ispravno).

## Notes for the next worker
- Svaki test koji mock-uje `next/headers` za i18n/request.ts mora sada vratiti i `headers` (npr. `headers: async () => ({ get: () => null })`).
- Poslije onError rukovaoca next/image ponovo postavlja src pa jsdom vraća apsolutnu `http://localhost:3000/_next/image?...`; testovi moraju parsirati URL (vidi imageSource u AS-099 testu).
- Gostova stranica /m/[token] je sada Suspense + async sadržaj; unit testovi koriste tests/helpers/resolve-async i mock `next/server` connection.
- Lokalno 5 živih cooldown testova pada zbog sata mašine (poznato iz M5 scrutiny); u ovom pokretanju nisu pali.
