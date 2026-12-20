# F061: „Trenutno nema“ za zaposlene

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F051, F032

## Assertion IDs covered
- AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
- AS-080: Zaposleni može vratiti proizvod u dostupne.
- AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## Draft scope
- Lista proizvoda sa prekidačem dostupnosti
- Server dozvoljava zaposlenom samo ovo polje

## Files (approximate)
src/app/osoblje/proizvodi/page.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F061-clarification.md)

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

- **Primary success test:** Unit testovi komponenti i server akcija + Playwright tok kroz panel — pokriva:
  - AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
  - AS-080: Zaposleni može vratiti proizvod u dostupne.
  - AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20, iz pregleda F060)
- Živa baza (provjereno): `private.products_guard` zaposlenom dozvoljava izmjenu samo `is_unavailable`; brisanje i dodavanje su samo za vlasnika. Za AS-081 dovoljan je živi test za SVAKO zabranjeno polje (naziv, cijena, kategorija, opis, is_hidden, position, venue_id) i brisanje; bazu mijenjati samo ako test nađe rupu.
- Akcija šalje izričitu vrijednost (nema / ima), ne „obrni“, da dva zaposlena ne ponište jedno drugo. Prikaz se vraća na staro ako izmjena ne uspije. Dvoklik šalje jednu izmjenu. Nula izmijenjenih redova nije uspjeh.
- Proizvodi grupisani po kategorijama istim redosljedom kao na meniju, sa pretragom po nazivu (meni može biti dug; č/ć/š/ž/đ i velika slova ne smiju smetati). Sakriveni proizvodi se ne prikazuju. Stanje je tekst, ne samo boja.
- Next (cacheComponents) čuva stanje ekrana pri odlasku i povratku (vidi HistoryList iz F060): lista mora pri povratku pokazati svježe stanje.
- Gostova strana (AS-079): e2e u kojem zaposleni označi proizvod, a gost poslije otvaranja/osvježavanja menija vidi „trenutno nema“ bez dugmeta za dodavanje; ako je već bio u korpi, slanje je odbijeno jasnom porukom. Zatim vraćanje (AS-080) i gost ga opet može dodati. Provjeriti da gostova stranica nije zastarjela iz keša.
- `.vitest/` (izvještaj testova) dodati u .gitignore.
- E2E pokretanja koja se prekinu ostavljaju test lokale u živoj bazi (F060 je ostavio 4 lokala i 2 korisnika). Poslije rada provjeriti da tvoja pokretanja nisu ostavila ništa; obrisati samo redove koje je napravilo tvoje pokretanje, po tačnom id-u.
