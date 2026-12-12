# F023: Isključivanje, uključivanje i „Aktivan (plaćen)“

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F022

## Assertion IDs covered
- AS-046: Superadmin može isključiti lokal sa plana, a svi podaci lokala ostaju sačuvani.
- AS-048: Nakon što superadmin ponovo uključi lokal, meni, stolovi i postojeći štampani QR kodovi rade kao prije.
- AS-049: Superadmin može označiti lokal kao „Aktivan (plaćen)“, što se prikazuje na kartici lokala.

## Draft scope
- Promjena statusa lokala: isključen / aktivan (plaćen) / proba
- Podaci se nikad ne brišu pri isključivanju

## Files (approximate)
src/app/admin/lokali/[id]/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F023-clarification.md)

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
  - AS-046: Superadmin može isključiti lokal sa plana, a svi podaci lokala ostaju sačuvani.
  - AS-048: Nakon što superadmin ponovo uključi lokal, meni, stolovi i postojeći štampani QR kodovi rade kao prije.
  - AS-049: Superadmin može označiti lokal kao „Aktivan (plaćen)“, što se prikazuje na kartici lokala.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
