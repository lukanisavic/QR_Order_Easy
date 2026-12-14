# F042: Kartice kategorija sa slikom

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F040

## Assertion IDs covered
- AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
- AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.

## Draft scope
- Mreža kartica sa slikom i nazivom, u redosljedu vlasnika
- Sakrij kategorije bez vidljivih proizvoda

## Files (approximate)
src/components/guest/category-grid.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F042-clarification.md)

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
  - AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
  - AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (F029)
AS-066: dodati test da gost vidi kategorije u redosljedu koji je vlasnik postavio (F029 je provjerio samo upit po position).

## Napomena orkestratora (F031)
`categories.image_url` je ili Supabase Storage URL ili relativna putanja `/galerija/...` (ugrađena galerija). Prikaz gosta mora podržati oba oblika.

## Dodatne tvrdnje (M4 scrutiny #6 — gostova polovina)
- AS-066 (gost vidi kategorije u redosljedu vlasnika)
Ove tvrdnje ostaju ne-zelene dok ovaj feature ne doda test sa stvarnom gostovom rutom (anon, bez service ključa).

## Napomena (orkestrator, 2026-12-14, iz F040)
get_guest_menu sortira kategorije po position, name; vlasnički panel (F137) koristi position, created_at, id. Uskladiti gostov redosljed sa panelom (AS-066 gostova polovina) i dodati test.
