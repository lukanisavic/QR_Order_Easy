# Handoff: F065 — Naziv, logo i boja lokala

## Status
COMPLETE

## Assertions covered
AS-155: PASS — unit (logika, akcije, forma), živi test (RLS: vlasnik mijenja svoj lokal, tuđi i osoblje ne mogu), Playwright tok kroz panel
AS-156: PASS — unit (potvrda putanje/magic bytes/veličina, klijentski tok), živi test sa pravim Storage-om (zamjena, brisanje starog, tuđi folder odbijen, lažna slika odbijena), Playwright upload
AS-157: PASS — unit (šema, čitljiva boja teksta, CSS varijable), živi test (meni gosta RPC vraća boju), Playwright: dugme korpe gosta ima boju lokala + bijeli tekst (desktop-chromium i pixel-7)

## Files changed
src/app/panel/podesavanja/page.tsx
src/app/panel/podesavanja/actions.ts
src/components/panel/venue-settings-section.tsx
src/components/panel/venue-settings-form.tsx
src/lib/venue/settings.ts
src/lib/venue/logo-client.ts
src/lib/guest/branding.ts
src/components/guest/cart/guest-menu-cart.tsx
src/components/guest/my-orders.tsx
messages/sr.json
messages/en.json
scripts/check-e2e-projects.mjs
tests/e2e/AS-155-AS-156-AS-157-guest-venue-settings.spec.ts
tests/unit/AS-155-venue-settings-logic.test.ts
tests/unit/AS-155-venue-settings-actions.test.ts
tests/unit/AS-155-venue-settings-ui.test.tsx
tests/unit/AS-156-logo-client.test.ts
tests/unit/AS-155-AS-156-AS-157-venue-settings-live.test.ts
tests/unit/AS-034-area-pages.test.tsx (mock nove sekcije)
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts (novi obavezni spec)
tests/unit/AS-098-guest-branding.test.tsx (toEqual -> toMatchObject jer stil sada nosi i --brand-contrast)

## Commands run
`npx vitest run` affected files (0)
`npx playwright test AS-155-AS-156-AS-157` (0) — desktop-chromium + pixel-7, 2 passed
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` = vitest run --coverage (0) — 192 files, 1408 tests; branch 91.77%
Supabase MCP execute_sql: provjera zaostalih test lokala i logo objekata (nijedan iz F065)

## Decisions made
- Nema nove migracije: venues.logo_url / brand_color, bucket venue-images i RLS (venues_update za vlasnika, venues_guard dozvoljava naziv/logo/boju, storage politike) već postoje (F008/F011/F030/F031). Provjereno čitanjem migracija; živi test potvrđuje.
- Logo ide istim obrascem kao slike kategorija: klijent smanji sliku i otprema direktno u `venue-images/<venueId>/logo/<uuid>.<ext>` (zaobilazi Vercel limit tijela), server action prima samo putanju, provjerava folder lokala, magic bytes i 5 MB, pa upisuje URL i briše stari objekat.
- Naziv/boja: zod šema dijeljena (forma + server); venue_id uvijek iz sesije vlasnika, nikad iz zahtjeva; prazna boja = null = podrazumijevana boja.
- Boja teksta: relativna luminansa, bira bijelu ili #111111 zavisno od kontrasta; stil gosta postavlja `--brand-color` i `--brand-contrast`; dugmad korpe, slanja porudžbine i "Poruči još" koriste `var(--brand-color, var(--primary))`, pa bez boje ostaje stara narandžasta.
- Brisanje loga traži dijalog potvrde (odluka 11); revalidatePath za /panel/podesavanja i /m.
- Pristup: komponenta panela i akcije provjeravaju ulogu owner; page.tsx omotan u PageGuard.

## Out-of-scope work needed
- Nema.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Playwright spec nazvan sa "guest" u imenu da radi i na pixel-7 i upisan u REQUIRED_SPECS jer provjerava i meni gosta.
AUTONOMOUS_DECISION: Samo gostov meni (korpa, slanje, moje porudžbine) koristi boju lokala; ostala dugmad (pozovi konobara, plati) ostaju neutralna.

## Notes for the next worker
- Ručni scenario (3 koraka): 1) vlasnik otvori /panel/podesavanja, promijeni naziv, klikne boju iz palete i Sačuvaj; 2) doda logo (JPG/PNG/WebP do 5 MB); 3) otvori meni gosta /m/<token>: naziv, logo i dugme korpe u boji lokala sa čitljivim tekstom. Izvršeno Playwright testom na lokalnom serveru (desktop i mobilni), ne ručno.
- Live baza: nakon mojih testova nema preostalih F065 lokala/korisnika/logo objekata. Postoje stari `test-e2e-f154 A/B ...` lokali iz ranijih puštanja (20.12.), nisu moji.
- Prvo puštanje punog paketa palo na AS-169 build zbog tipskih grešaka koje sam popravio; AS-034-area-pages je trebao mock nove sekcije (server-only).
