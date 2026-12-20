# Handoff: F060 — Istorija posluženih porudžbina

## Status
COMPLETE

## Assertions covered
AS-137: PASS — unit (logika prozora od 7 dana, kursor, bez duplikata, vremenska zona; upit: venue_id + status served + served_at >= granica, sort (served_at, id) opadajuće; komponenta: kartice sa brojem, stolom, vremenom, stavkama, napomenama, ukupnim; prazno, greška, „Učitaj još“, ponovni prikaz ekrana učitava iznova; server komponenta: zabranjena uloga ne čita ništa, čita samo svoj lokal) + e2e (32 poslužene: prvo 30 pa „Učitaj još“ do 32; starija od 7 dana, aktivna i tuđi lokal se ne vide; tek posluženo vidljivo nakon povratka na ekran)
AS-135 (dopuna iz pregleda F059): PASS — „Pokušaj ponovo“ odmah učitava i spisak stolova; ponovni neuspjeh ostavlja poruku (2 nova testa)

## Files changed
src/lib/staff/history.ts
src/lib/staff/history-query.ts
src/components/staff/staff-history.tsx
src/components/staff/history-list.tsx
src/app/osoblje/istorija/page.tsx
src/components/staff/tables-grid.tsx
messages/sr.json
messages/en.json
supabase/migrations/20261224100000_orders_served_history_idx.sql
tests/unit/AS-137-served-history.test.tsx
tests/unit/AS-137-served-history-query.test.ts
tests/unit/AS-135-AS-136-tables-overview.test.tsx
tests/e2e/AS-137-served-history.spec.ts
missions/20261212-224210/handoffs/evidence/F060-history.png
missions/20261212-224210/handoffs/F060-handoff.md

## Commands run
`npx vitest run --coverage` (0) — 156 fajlova, 1154 testova prošlo; pokrivenost: linije 95.38, grane 90.64, funkcije 93.58
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npx playwright test tests/e2e/AS-137-served-history.spec.ts --project=desktop-chromium` (0) — lokalni server
Supabase MCP `apply_migration` (indeks orders_venue_served_idx primijenjen na živu bazu)

## Decisions made
- Prozor od 7 dana je klizni po `served_at`; granica se računa jednom po otvaranju liste i koristi za sve stranice.
- Stranice po 30 sa kursorom (served_at, id) (keyset), ne offset: nova poslužena porudžbina ne pomjera učitane redove. Traži se 31 red da se zna ima li još. Vrijednost served_at se vraća bazi nepromijenjena (mikrosekunde).
- Djelimični indeks `(venue_id, served_at desc, id desc) where status='served'` dodan migracijom (primijenjen i preko MCP-a).
- `export const dynamic` nije moguć (next.config ima cacheComponents). Pokazalo se da Next u tom režimu čuva stanje ekrana pri povratku (Activity), pa lista pri ponovnom prikazivanju iznova učitava prvu stranicu (neuspjeh ostavlja prikazano). Pokriveno unit i e2e testom.
- Ispravka F059: „Pokušaj ponovo“ u TablesGrid zove i reload(false) i učitavanje stolova (izdvojen refreshTables).
- Ko je prihvatio/poslužio nije prikazano (AS-139, F062). Čitanje preko browser klijenta + RLS, uz filter po venue_id; nema Server Action jer nema izmjena.

## Out-of-scope work needed
- Nema. (Screenshot je /osoblje/istorija desktop; mobilni nije posebno slikan.)

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: veličina stranice 30 i tekst „Učitaj još“ odabrani po „Dopuni orkestratora“ bez dalje specifikacije.

## Notes for the next worker
- Manuelni scenario (lokalni server, izvršen kroz e2e): 1) prijava kao osoblje, otvoriti Istorija; 2) vidi se 30 najnovijih posluženih, „Učitaj još“ dovodi preostale; 3) novo posluženo se vidi poslije povratka na ekran.
- vitest ne mijenja ništa u user-event: paket nije instaliran, koristiti fireEvent.
- `vi.fn().mockImplementation(throw)` za fetchServedPage unutar server komponente davao je lažni pad testa; u testu je greška simulirana preko server createClient mocka.
