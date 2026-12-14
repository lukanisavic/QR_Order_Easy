# F043: Lista proizvoda kategorije

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F042

## Assertion IDs covered
- AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.
- AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
- AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.

## Draft scope
- Naziv, opis, cijena
- Proizvod koji „trenutno nema“ prikazan kao nedostupan, bez dugmeta za dodavanje

## Files (approximate)
src/components/guest/product-list.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F043-clarification.md)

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
  - AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.
  - AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
  - AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (F032, AS-076)
Sve cijene prikazivati isključivo preko `formatPrice` iz `src/lib/format/price.ts` (format „3,50 €“).

## Napomena orkestratora (F033, AS-072/074/075)
Gostov meni mora filtrirati `is_hidden = false` i čitati svježe (bez keširanja), tako da promjena cijene/sakrivanja odmah važi. Dodati e2e: vlasnik promijeni cijenu i sakrije proizvod → gost odmah vidi novu cijenu i ne vidi sakriveni proizvod.

## Dodatne tvrdnje (M4 scrutiny #6 — gostova polovina)
- AS-072, AS-074, AS-075 (gost odmah vidi novu cijenu, ne vidi sakriven proizvod; bez keša). F033 e2e „gost“ provjera je cirkularna (service ključ) — zamijeniti pravom anon provjerom.
Ove tvrdnje ostaju ne-zelene dok ovaj feature ne doda test sa stvarnom gostovom rutom (anon, bez service ključa).
