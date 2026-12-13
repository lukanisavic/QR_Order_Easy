# F022: Odobravanje i odbijanje lokala

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F021

## Assertion IDs covered
- AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
- AS-044: Odobrenjem lokala počinje probni period od 30 dana od dana odobrenja.
- AS-045: Superadmin može odbiti zahtjev na čekanju; odbijeni vlasnik se ne može prijaviti u panel.

## Draft scope
- Dugme Odobri: status proba, proba do = danas + 30 dana
- Dugme Odbij sa potvrdom

## Files (approximate)
src/app/admin/lokali/[id]/actions.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F022-clarification.md)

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
  - AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
  - AS-044: Odobrenjem lokala počinje probni period od 30 dana od dana odobrenja.
  - AS-045: Superadmin može odbiti zahtjev na čekanju; odbijeni vlasnik se ne može prijaviti u panel.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (M2 UX)
- Odbijeni vlasnik se trenutno vodi na `/na-cekanju` (tekst ispravan, URL kaže „pending“). Razmotriti posebnu rutu ili neutralan naziv; ostaviti postojeći tekst „Zahtjev nije odobren“.
- Ponovo provjeriti drugu polovinu AS-045 (superadmin odbija) end-to-end.
