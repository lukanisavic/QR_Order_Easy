# F051: Okvir panela osoblja

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F016, F002

## Assertion IDs covered
- AS-140: Panel osoblja je upotrebljiv na telefonu, tabletu i računaru.
- AS-038: Zaposleni ne može otvoriti stranice vlasnika za proizvode, kategorije, stolove i QR, zaposlene, statistiku i podešavanja.

## Draft scope
- Tabovi: Aktivne, Stolovi, Istorija, Proizvodi (dostupnost)
- Izgled za telefon, tablet i računar

## Files (approximate)
src/app/osoblje/layout.tsx, src/app/osoblje/page.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F051-clarification.md)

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
  - AS-140: Panel osoblja je upotrebljiv na telefonu, tabletu i računaru.
  - AS-038: Zaposleni ne može otvoriti stranice vlasnika za proizvode, kategorije, stolove i QR, zaposlene, statistiku i podešavanja.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (revizija F018)
U stvarnu navigaciju panela dodati link „Moj nalog“ ka /nalog (promjena lozinke) i izbor jezika iz F019.

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20, CI run 50617018568 pao)
- Stavka nije gotova dok e2e job nije zelen. Run 169 (0ed0d84) je pao iz poznatog razloga (popravljen u a140254), pa nije dokaz da je ovaj pad slučajan.
- U CI uključiti i Playwright `github` reporter (uz postojeće), a `scripts/check-e2e-projects.mjs` da greške ispisuje i kao `::error::`, da se naziv palog testa i poruka vide u javnim anotacijama (`/check-runs/<job id>/annotations`).
- Naći i popraviti stvarni uzrok; bez slabljenja testova, bez dodavanja retry-a da sakrije pad.
