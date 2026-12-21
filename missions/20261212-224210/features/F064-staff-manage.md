# F064: Lista zaposlenih, nova lozinka, uklanjanje

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F063

## Assertion IDs covered
- AS-145: Vlasnik vidi listu svojih zaposlenih.
- AS-146: Vlasnik može postaviti novu lozinku zaposlenom.
- AS-147: Vlasnik može ukloniti zaposlenog; uklonjeni zaposleni se više ne može prijaviti i gubi pristup panelu.
- AS-148: Vlasnik ne vidi zaposlene drugih lokala.

## Draft scope
- Lista zaposlenih lokala
- Postavi novu lozinku
- Ukloni zaposlenog (brisanje naloga i prekid sesije)

## Files (approximate)
src/app/panel/zaposleni/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F064-clarification.md)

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
- Uklanjanje: admin.deleteUser → sesije prestaju; postojeće porudžbine zadržavaju ime zaposlenog (snapshot imena).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi komponenti i server akcija + Playwright tok kroz panel — pokriva:
  - AS-145: Vlasnik vidi listu svojih zaposlenih.
  - AS-146: Vlasnik može postaviti novu lozinku zaposlenom.
  - AS-147: Vlasnik može ukloniti zaposlenog; uklonjeni zaposleni se više ne može prijaviti i gubi pristup panelu.
  - AS-148: Vlasnik ne vidi zaposlene drugih lokala.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (M6 scrutiny FU-5)
- Vlasnik ne može preimenovati osoblje zbog `profiles_guard` (dozvoljava samo sopstvene izmjene) — ako ovaj dio zahtijeva preimenovanje, proširiti guard novom migracijom samo za vlasnika istog lokala.
- Uklanjanje zaposlenog dok ima porudžbine: `orders_status_flow` ne dozvoljava mijenjanje `accepted_by`; brisanje profila ne smije pokušati da mijenja stare porudžbine (FK ON DELETE ne smije biti SET NULL na kolonama koje guard štiti) — imena u porudžbinama ostaju sačuvana kroz snapshot (`accepted_by_name`/`served_by_name`). Provjeri FK ponašanje uživo kroz MCP i dodaj live test brisanja zaposlenog koji ima prihvaćene porudžbine.

## Dopuna orkestratora (pregled F063)
- Zaposleni se prave u `src/lib/auth/staff.ts` (`createStaff`, interna adresa `<username>@staff.qr-order-easy.invalid`, profil role staff). Lista zaposlenih već postoji u `src/components/panel/staff-section.tsx` na `/panel/zaposleni` — proširi je (nova lozinka, uklanjanje), ne pravi novu.
- Pravilo test podataka (`scripts/test-data-rules.mjs`) ne pokriva domen `@staff.qr-order-easy.invalid`: proširi ga tako da hvata SAMO adrese koje počinju sa `test` (npr. `test-` ili `test.`) na tom domenu i sadrže sufiks ovog puštanja; dodaj slučajeve u `AS-165-test-data-rules.test.ts` (pravi zaposleni bez test prefiksa se NE bira). Uskladi AS-030 i F063 live testove da koriste takve adrese.
- Sve akcije (nova lozinka, uklanjanje) moraju provjeriti da je pozivalac vlasnik ISTOG lokala kao zaposleni (ne samo „neki vlasnik“); live test sa vlasnikom drugog lokala mora biti odbijen.
