# F069: Statistika vlasnika

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 45 minutes
**Depends on:** F067, F027

## Assertion IDs covered
- AS-149: Vlasnik vidi broj porudžbina za danas, ovu sedmicu i ovaj mjesec.
- AS-150: Vlasnik vidi 10 najprodavanijih proizvoda po količini za izabrani period.
- AS-152: Odbijene porudžbine se ne računaju u prosječno vrijeme posluženja ni u najprodavanije proizvode.
- AS-153: Statistika se može pregledati sedmično i mjesečno, uključujući periode starije od 7 dana.

## Draft scope
- Brojevi: danas, sedmica, mjesec
- Top 10 proizvoda za izabrani period
- Grafik sedmično/mjesečno (recharts)

## Files (approximate)
src/app/panel/statistika/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F069-clarification.md)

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
  - AS-149: Vlasnik vidi broj porudžbina za danas, ovu sedmicu i ovaj mjesec.
  - AS-150: Vlasnik vidi 10 najprodavanijih proizvoda po količini za izabrani period.
  - AS-152: Odbijene porudžbine se ne računaju u prosječno vrijeme posluženja ni u najprodavanije proizvode.
  - AS-153: Statistika se može pregledati sedmično i mjesečno, uključujući periode starije od 7 dana.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.
