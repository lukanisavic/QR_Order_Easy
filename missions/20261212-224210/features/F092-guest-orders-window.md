# F092: Gost vidi porudžbine iz posljednja 4 sata

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 15 minutes
**Depends on:** F047

## Assertion IDs covered
- AS-171: Gost vidi porudžbine sa svog uređaja iz posljednja 4 sata; starije porudžbine mu se ne prikazuju.

## Draft scope
- RPC get_device_orders vraća samo porudžbine uređaja mlađe od 4 sata
- Test sa porudžbinom starom 5 h koja se ne vraća
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F047)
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
- device_token = crypto.randomUUID() u localStorage (ključ po lokalu).
- RPC `get_device_orders(table_token, device_token)` vraća porudžbine tog uređaja za taj lokal (prozor iz funkcionalnih odluka).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** unit + integracioni test (i Playwright za ekrane) — pokriva:
  - AS-171: Gost vidi porudžbine sa svog uređaja iz posljednja 4 sata; starije porudžbine mu se ne prikazuju.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

- Napomena orkestratora (2026-12-17, iz F047): get_device_orders (migracija 20261217120000) već filtrira posljednja 4 sata — F092 treba provjeriti granicu (tačno 4h), dodati testove sa AS-171 i ne duplirati logiku.
