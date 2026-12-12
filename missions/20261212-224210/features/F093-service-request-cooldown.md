# F093: Ponovni poziv konobara/plaćanja tek nakon 1 minute

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 15 minutes
**Depends on:** F049

## Assertion IDs covered
- AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
- AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.

## Draft scope
- Server odbija novi zahtjev iste vrste sa istog uređaja/stola mlađi od 60 s
- Dugme pokazuje „Konobar je pozvan ✓“ / „Zahtjev poslat ✓“ sa odbrojavanjem
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F049)
- Način: Server-rendered stranica + male klijentske komponente; podaci gosta samo preko RPC funkcija sa tokenom stola
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Meni < 3 s na 4G (AS-119); akcije gosta < 1 s
- Pristup: Gost bez naloga; samo podaci tog stola/uređaja preko security definer RPC
- Ekrani: Prvo mobilni (375 px), radi i na tabletu/desktopu

### Follow-up decisions
- Jezik: Sav tekst gosta na srpskom (AS-116/117)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** unit + integracioni test (i Playwright za ekrane) — pokriva:
  - AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
  - AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
