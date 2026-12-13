# F104: Datum „plaćeno do“ za plaćene lokale

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F023, F026

## Assertion IDs covered
- AS-187: Kada superadmin označi lokal kao „Aktivan (plaćen)“, upisuje datum „plaćeno do“ koji se prikazuje na kartici lokala.
- AS-188: Lokal čiji datum „plaćeno do“ ističe u narednih 7 dana pojavljuje se u superadmin listi lokala koji ističu.

## Draft scope
- Polje datuma pri označavanju „Aktivan (plaćen)“ (venues.paid_until)
- Prikaz na kartici lokala
- Lista „ističe za 7 dana“ uključuje i paid_until; bez automatskog isključivanja
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F023)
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
  - AS-187: Kada superadmin označi lokal kao „Aktivan (plaćen)“, upisuje datum „plaćeno do“ koji se prikazuje na kartici lokala.
  - AS-188: Lokal čiji datum „plaćeno do“ ističe u narednih 7 dana pojavljuje se u superadmin listi lokala koji ističu.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (nakon F023)
F023 pri ponovnom uključivanju vraća `active` ako postoji `paid_until`, inače `trial`. Ovdje razmotriti: šta ako je `paid_until` ili `trial_ends_at` već u prošlosti — prikaz i status moraju biti dosljedni (npr. upozorenje na kartici). Dodati test.

## Napomena orkestratora (M3 scrutiny 2. prolaz)
- „Aktivan (plaćen)“ nikad ne ističe poslije datuma plaćanja — definisati i testirati šta se dešava (npr. prikaz upozorenja i/ili prelaz statusa) kad `paid_until` prođe.
- Ponovno uključivanje na probu zadržava stari `trial_ends_at` koji je možda prošao — riješiti dosljedno.
- (M3 UX) Kartica „Aktivan (plaćen)“ i dalje prikazuje stari datum „Proba ističe“; odbijena kartica „Proba ističe: nema probe“. Prikazivati red probe samo za lokale na probi.
