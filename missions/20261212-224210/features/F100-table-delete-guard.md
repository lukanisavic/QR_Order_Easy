# F100: Zabrana brisanja stola sa aktivnom porudžbinom

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 15 minutes
**Depends on:** F034, F010

## Assertion IDs covered
- AS-182: Sto koji ima neposluženu i neodbijenu porudžbinu ne može biti obrisan; vlasnik vidi poruku zašto.

## Draft scope
- Server provjerava neposlužene i neodbijene porudžbine stola
- Poruka: „Sto ima aktivne porudžbine — prvo ih završite.“
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F034)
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
  - AS-182: Sto koji ima neposluženu i neodbijenu porudžbinu ne može biti obrisan; vlasnik vidi poruku zašto.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (F034)
Trenutno brisanje stola kaskadno briše i njegove porudžbine. Osim zabrane brisanja stola sa aktivnom porudžbinom (AS-182), provjeriti da brisanje stola NE briše završene porudžbine koje služe za istoriju/statistiku (F060/F067) — npr. `on delete set null` za `orders.table_id` uz snimak naziva stola, ili soft delete. Odluku zapisati u handoff i dodati test.
