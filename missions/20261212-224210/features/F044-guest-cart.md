# F044: Korpa: dodaj, količina, ukloni, čuvanje

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F043

## Assertion IDs covered
- AS-102: Gost može dodati proizvod u korpu i brojač korpe se odmah ažurira.
- AS-103: Gost može promijeniti količinu stavke u korpi.
- AS-104: Gost može ukloniti stavku iz korpe.
- AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.

## Draft scope
- Stanje korpe po stolu u localStorage
- Brojač na dugmetu korpe

## Files (approximate)
src/components/guest/cart/*, src/lib/guest/cart.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F044-clarification.md)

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

- **Primary success test:** Unit testovi komponenti + Playwright tok na mobilnom profilu — pokriva:
  - AS-102: Gost može dodati proizvod u korpu i brojač korpe se odmah ažurira.
  - AS-103: Gost može promijeniti količinu stavke u korpi.
  - AS-104: Gost može ukloniti stavku iz korpe.
  - AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (F032, AS-076)
Sve cijene prikazivati isključivo preko `formatPrice` iz `src/lib/format/price.ts` (format „3,50 €“).
