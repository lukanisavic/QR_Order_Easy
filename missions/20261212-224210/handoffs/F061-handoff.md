# Handoff: F061 — „Trenutno nema“ za zaposlene

## Status
COMPLETE

## Assertions covered
AS-079: PASS — unit (grupisanje po meniju, pretraga bez dijakritika, izričita vrijednost, akcija, prikaz stanja tekstom, vraćanje na staro pri grešci, dvoklik = jedna izmjena, ponovni prikaz učitava iznova) + živa baza (zaposleni mijenja is_unavailable) + e2e na desktop-chromium i pixel-7 (zaposleni označi; gost sa proizvodom već u korpi dobije odbijeno slanje s imenom proizvoda; poslije osvježavanja gost vidi „trenutno nema“ bez dugmeta za dodavanje)
AS-080: PASS — unit (izričito false) + živa baza + e2e (vraćanje; gost opet vidi dugme za dodavanje)
AS-081: PASS — živi test (prave JWT sesije) za SVAKO zabranjeno polje (name, price, category_id, description, is_hidden, position, venue_id), kombinaciju is_unavailable+cijena, brisanje, dodavanje, drugi lokal; vlasnik i dalje smije mijenjati cijenu. Baza NIJE mijenjana (nema rupe). Server akcija: zabranjena za anonimnog i ostale uloge, šalje samo is_unavailable

## Files changed
src/lib/staff/products.ts
src/lib/staff/products-query.ts
src/components/staff/staff-products.tsx
src/components/staff/products-list.tsx
src/app/osoblje/proizvodi/page.tsx
src/app/osoblje/actions.ts
messages/sr.json
messages/en.json
.gitignore
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/unit/AS-079-AS-080-staff-products-logic.test.ts
tests/unit/AS-079-AS-080-staff-products-action.test.ts
tests/unit/AS-079-AS-080-staff-products.test.tsx
tests/unit/AS-079-AS-080-AS-081-products-live.test.ts
tests/e2e/AS-079-AS-080-AS-081-guest-staff-products.spec.ts
missions/20261212-224210/handoffs/evidence/F061-products-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F061-products-pixel-7.png
missions/20261212-224210/handoffs/F061-handoff.md

## Commands run
`npx vitest run --coverage` (0) — 160 fajlova, 1201 testova prošlo; pokrivenost: linije 94.69, grane 90.9, funkcije 93.76 (prvi pokušaj: jedan živi test AS-120 pao na isteku 30 s beforeAll, sam prošao 6/6, ponovni puni krug čist)
`npx tsc --noEmit` (0)
`npx eslint src tests scripts` (0)
`npx playwright test tests/e2e/AS-079-AS-080-AS-081-guest-staff-products.spec.ts` (0) — desktop-chromium i pixel-7 prošli
Supabase MCP `execute_sql` (samo čitanje: provjera ostataka test podataka)

## Decisions made
- Čitanje preko browser/server klijenta + RLS uz filter po venue_id; izmjena samo preko Server Action `setProductUnavailableAction` (zod + uloga staff/owner + `.eq(venue_id)`; šalje samo `is_unavailable`; nula redova = not_found, ne uspjeh).
- Izričita vrijednost (nema/ima), ne „obrni“. Optimistički prikaz sa vraćanjem na staro pri grešci; zaključavanje po proizvodu (dvoklik = jedna izmjena).
- Grupisanje kao na meniju gosta (kategorije position, created_at, id; proizvodi position, name). Sakriveni se ne čitaju. Pretraga koristi postojeći `normalizeSearch` (č/ć/š/ž/đ i velika slova).
- Ponovni prikaz ekrana (Activity) učitava svježe stanje, isto kao HistoryList u F060.
- Gostova strana je već dinamička (RPC bez keša); akcija ipak zove revalidatePath("/osoblje/proizvodi") i ("/m/[token]","page"). Gost već podržava nedostupno (product-list, cart, submit_order product_unavailable) — nije mijenjano.
- e2e fajl ima „guest“ u nazivu da ga pokrene i projekat pixel-7 (GUEST_SPECS); dodat u REQUIRED_SPECS i njegov unit test.
- `.vitest/` dodat u .gitignore.
- Verifikacija žive baze: `private.products_guard` potvrđen testom, bez migracije.

## Out-of-scope work needed
- Nema. Napomena: 4 test lokala `test-e2e-f154 A/B` (i 2 korisnika) iz F060 i stariji `test-e2e-f47/f30` ostaci i dalje postoje u živoj bazi; moje pokretanje nije ostavilo ništa. Čišćenje po tačnom id-u je posao orkestratora.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: tekstovi dugmadi „Označi da nema“ / „Vrati u ponudu“ i toast poruke odabrani bez dalje specifikacije.

## Notes for the next worker
- Manuelni scenario (izvršen kroz e2e na lokalnom serveru): 1) prijava kao osoblje, tab Proizvodi; 2) „Označi da nema“ na Sok, stanje postaje „Trenutno nema“; 3) gost poslije osvježavanja vidi proizvod nedostupnim bez dugmeta, pa vraćanje u ponudu.
- Playwright: dugme na panelu se klika u toPass petlji jer klik prije hidratacije ne radi ništa.
- Bulk insert u supabase-js: svi redovi moraju imati iste ključeve (nedostajući ključ postaje NULL, ne default).
- Evidencija: screenshot panela je u handoffs/evidence/F061-products-*.png.
