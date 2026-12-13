# F047: Dodatne porudžbine i „moje porudžbine“

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F046

## Assertion IDs covered
- AS-110: Nakon slanja gost može dodati nove proizvode i poslati dodatnu porudžbinu za isti sto.
- AS-113: Gost vidi samo porudžbine poslate sa svog uređaja, ne porudžbine drugih gostiju.
- AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.

## Draft scope
- Nasumični token uređaja gosta u localStorage
- Gost čita samo porudžbine sa svojim tokenom (preko serverske funkcije)
- Nakon slanja može odmah poručiti ponovo

## Files (approximate)
src/lib/guest/device.ts, src/components/guest/my-orders.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F047-clarification.md)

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

- **Primary success test:** Unit testovi komponenti + Playwright tok na mobilnom profilu — pokriva:
  - AS-110: Nakon slanja gost može dodati nove proizvode i poslati dodatnu porudžbinu za isti sto.
  - AS-113: Gost vidi samo porudžbine poslate sa svog uređaja, ne porudžbine drugih gostiju.
  - AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (M2 scrutiny 3. prolaz, FU-3)
Trigger `orders_before_insert` (dnevni broj porudžbine) zavisi od toga šta pozivalac vidi. Učiniti numerisanje nezavisnim od vidljivosti (SECURITY DEFINER trigger funkcija sa `search_path = `, ili slanje porudžbine kroz SECURITY DEFINER funkciju). Test: druga porudžbina istog dana u istom lokalu dobija broj 2, i kad je šalje gost.
