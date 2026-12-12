# F016: Preusmjeravanje po ulozi i zaštita stranica

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F015

## Assertion IDs covered
- AS-034: Nakon prijave superadmin dolazi na superadmin panel, vlasnik na panel lokala, a zaposleni na panel osoblja.
- AS-035: Nakon odjave, otvaranje zaštićene stranice preusmjerava na prijavu.
- AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.
- AS-037: Vlasnik i zaposleni ne mogu otvoriti stranice superadmin panela.
- AS-038: Zaposleni ne može otvoriti stranice vlasnika za proizvode, kategorije, stolove i QR, zaposlene, statistiku i podešavanja.

## Draft scope
- Nakon prijave: superadmin → /admin, vlasnik → /panel, zaposleni → /osoblje
- Zaštita layout-a po ulozi + provjera na serveru
- Odjava

## Files (approximate)
src/proxy.ts, src/app/admin/layout.tsx, src/app/panel/layout.tsx, src/app/osoblje/layout.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F016-clarification.md)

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
  - AS-034: Nakon prijave superadmin dolazi na superadmin panel, vlasnik na panel lokala, a zaposleni na panel osoblja.
  - AS-035: Nakon odjave, otvaranje zaštićene stranice preusmjerava na prijavu.
  - AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.
  - AS-037: Vlasnik i zaposleni ne mogu otvoriti stranice superadmin panela.
  - AS-038: Zaposleni ne može otvoriti stranice vlasnika za proizvode, kategorije, stolove i QR, zaposlene, statistiku i podešavanja.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
