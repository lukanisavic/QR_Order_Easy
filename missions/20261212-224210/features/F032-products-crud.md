# F032: Proizvodi: dodaj, izmijeni, obriši

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F028

## Assertion IDs covered
- AS-070: Vlasnik može dodati proizvod sa nazivom, opcionim opisom, cijenom i kategorijom.
- AS-071: Cijena proizvoda mora biti pozitivan broj sa najviše dvije decimale; drugačiji unos se odbija.
- AS-073: Vlasnik može trajno obrisati proizvod.
- AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.

## Draft scope
- Lista proizvoda po kategorijama
- Forma: naziv, opis, cijena, kategorija (zod)
- Format cijene „3,50 €“ (pomoćna funkcija)
- Trajno brisanje uz potvrdu

## Files (approximate)
src/app/panel/proizvodi/*, src/lib/format/price.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F032-clarification.md)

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
  - AS-070: Vlasnik može dodati proizvod sa nazivom, opcionim opisom, cijenom i kategorijom.
  - AS-071: Cijena proizvoda mora biti pozitivan broj sa najviše dvije decimale; drugačiji unos se odbija.
  - AS-073: Vlasnik može trajno obrisati proizvod.
  - AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.
