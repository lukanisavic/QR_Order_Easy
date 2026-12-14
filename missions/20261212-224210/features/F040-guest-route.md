# F040: Otvaranje menija preko QR tokena

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F035, F038

## Assertion IDs covered
- AS-087: Otvaranje adrese iz QR koda prikazuje meni tog lokala i naziv prepoznatog stola.
- AS-094: Adresa sa nepostojećim tokenom prikazuje stranicu „QR kod nije pronađen“.
- AS-097: Gost otvara meni u browseru bez instalacije aplikacije i bez naloga.
- AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
- AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.
- AS-116: Sav tekst interfejsa menija za gosta (npr. „Korpa“, „Poruči“) je na srpskom.
- AS-117: Meni za gosta nema prekidač jezika.

## Draft scope
- Ruta /m/[token] pronalazi lokal i sto
- Poruke: kod nije pronađen / kod nije aktivan / poručivanje trenutno nije dostupno (isključen lokal)
- Bez prijave i bez instalacije
- Sav tekst menija gosta na srpskom, bez prekidača jezika

## Files (approximate)
src/app/m/[token]/page.tsx, src/lib/guest/resolve.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F040-clarification.md)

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
  - AS-087: Otvaranje adrese iz QR koda prikazuje meni tog lokala i naziv prepoznatog stola.
  - AS-094: Adresa sa nepostojećim tokenom prikazuje stranicu „QR kod nije pronađen“.
  - AS-097: Gost otvara meni u browseru bez instalacije aplikacije i bez naloga.
  - AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
  - AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.
  - AS-116: Sav tekst interfejsa menija za gosta (npr. „Korpa“, „Poruči“) je na srpskom.
  - AS-117: Meni za gosta nema prekidač jezika.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (M2 scrutiny FU-7)
Gostov meni MORA ignorisati kolačić `NEXT_LOCALE` (panel ga postavlja po uređaju) i uvijek prikazivati srpski (AS-116/AS-117). Dodati test za to.

## Napomena orkestratora (M3 scrutiny #1, AS-048)
Razriješiti originalni token stola kroz rutu za goste prije isključivanja, tokom isključenja (poruka, bez menija) i poslije ponovnog uključivanja (isti meni). AS-048 se tek tada smatra potpuno dokazanim.

## Napomena orkestratora (F038)
`/m/<token>` mora čitati `tables.is_active` i za neaktivan kod prikazati poruku „kod nije aktivan“ bez menija i bez mogućnosti porudžbine (AS-092). Gost (anon) nema pristup tabelama — čitanje ide kroz SECURITY DEFINER RPC sa `search_path = `, koji vraća samo ono što gost smije vidjeti.

## Dodatne tvrdnje (M4 scrutiny #6 — gostova polovina)
- AS-092 (neaktivan kod: poruka, bez menija)
- AS-093 (ponovo aktiviran kod: isti token, meni radi)
Ove tvrdnje ostaju ne-zelene dok ovaj feature ne doda test sa stvarnom gostovom rutom (anon, bez service ključa).

## Napomena (orkestrator, 2026-12-14, M4 UX)
Gostove polovine AS-066 (redosljed kategorija), AS-072, AS-074, AS-075, AS-092 („kod nije aktivan“), AS-093 vlasnička strana je potvrđena u M4; M5 UX mora ih provjeriti kroz /m/[token]. Testovi u M5 featurima (F040/F042/F043/F046) treba da ih pokriju.
