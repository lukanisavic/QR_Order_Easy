# F033: Promjena cijene i sakrivanje proizvoda

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F032

## Assertion IDs covered
- AS-072: Kada vlasnik promijeni cijenu, gost vidi novu cijenu pri sljedećem otvaranju menija.
- AS-074: Vlasnik može privremeno sakriti proizvod i sakriveni proizvod se ne prikazuje gostu.
- AS-075: Vlasnik može vratiti sakriveni proizvod i on se ponovo prikazuje gostu.

## Draft scope
- Brza izmjena cijene u listi
- Prekidač Sakrij/Prikaži
- Meni gosta se čita svježe iz baze

## Files (approximate)
src/app/panel/proizvodi/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F033-clarification.md)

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
  - AS-072: Kada vlasnik promijeni cijenu, gost vidi novu cijenu pri sljedećem otvaranju menija.
  - AS-074: Vlasnik može privremeno sakriti proizvod i sakriveni proizvod se ne prikazuje gostu.
  - AS-075: Vlasnik može vratiti sakriveni proizvod i on se ponovo prikazuje gostu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dodatno (orkestrator, nakon F032)
Grana pokrivenosti je tek 90,78% (prag 90%). U ovom feature-u podići pokrivenost za `src/components/panel/categories-section.tsx` i `src/app/panel/kategorije/image-action.ts` (testovi ponašanja, ne samo linije), da ostane rezerva.
