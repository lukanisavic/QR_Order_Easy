# F099: Potvrda brisanja kategorije sa brojem proizvoda

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 15 minutes
**Depends on:** F028, F032

## Assertion IDs covered
- AS-181: Potvrda brisanja kategorije navodi broj proizvoda koji će biti obrisani, a nakon potvrde brišu se i ti proizvodi.

## Draft scope
- Dijalog: „Obrisaće se i N proizvoda. Nastaviti?“
- Nakon potvrde brišu se kategorija i njeni proizvodi
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F028)
- Način: Server komponenta za čitanje + Server Actions za izmjene (zod + provjera uloge), klijentske komponente samo za interakciju
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Akcija < 500 ms (p95), ekran < 2 s
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Potvrde brisanja: Dijalog potvrde za svako brisanje
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** unit + integracioni test (i Playwright za ekrane) — pokriva:
  - AS-181: Potvrda brisanja kategorije navodi broj proizvoda koji će biti obrisani, a nakon potvrde brišu se i ti proizvodi.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Napomena orkestratora (F030)
Brisanje kategorije trenutno ostavlja njenu sliku u storage bucketu `venue-images`. Pri brisanju kategorije obrisati i njen fajl (samo ako je iz našeg bucketa, ne iz ugrađene galerije), sa testom.

## Dodatno (orkestrator, CI stabilnost)
Korak „Start local Supabase“ u `.github/workflows/ci.yml` povremeno pada (Docker registry rate limit / zauzet port) — već dva puta je trebao prazan commit. Dodati ponovni pokušaj tog koraka (npr. do 3 pokušaja sa `supabase stop --no-backup` između i pauzom), u oba joba.
