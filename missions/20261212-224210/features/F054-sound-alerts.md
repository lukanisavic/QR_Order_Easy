# F054: Zvučni signal za novu porudžbinu

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F052

## Assertion IDs covered
- AS-125: Dolazak nove porudžbine pušta zvučni signal.
- AS-128: Panel ima dugme za aktiviranje zvuka i jasno pokazuje kada zvuk nije aktivan.

## Draft scope
- Sopstveni kratki zvuk u public/
- Dugme „Uključi zvuk“ (pravilo browsera) i oznaka kada zvuk nije aktivan

## Files (approximate)
src/lib/sound/*, public/zvuk/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F054-clarification.md)

- Način: Server komponenta za čitanje + Server Actions za izmjene (zod + provjera uloge), klijentske komponente samo za interakciju
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Lista u klijentskom stanju, inicijalno sa servera, ažurira se iz Realtime događaja; pri ponovnom spajanju ponovo učitava
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Događaj vidljiv < 2 s (AS-122/132)
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Prekid veze: Oznaka „Veza prekinuta“ + automatsko ponovno spajanje i učitavanje
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Web Audio API; sopstveni kratki zvuk (generisan, bez licence) u public/zvuk/.
- Browser zahtijeva klik: dugme „Uključi zvuk“, ikona precrtanog zvučnika dok zvuk nije aktiviran.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni/Playwright test sa dva konteksta (promjena stiže < 2 s) — pokriva:
  - AS-125: Dolazak nove porudžbine pušta zvučni signal.
  - AS-128: Panel ima dugme za aktiviranje zvuka i jasno pokazuje kada zvuk nije aktivan.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20)
- Zvuk mora raditi na SVIM tabovima panela osoblja (Aktivne, Stolovi, Istorija, Proizvodi), ne samo na /osoblje: slušanje i zvuk smjestiti u layout osoblja (klijentska komponenta/provider). StaffNav sada koristi `<a href>` (puno učitavanje gasi aktivaciju zvuka) — preći na next/link da layout i AudioContext prežive promjenu taba. Izbjeći dvije pretplate sa istim nazivom kanala; najbolje jedna zajednička pretplata koju koristi i lista porudžbina.
- Zvuk se pušta jednom za svaku novu porudžbinu u statusu pending, i kad je pronađena ponovnim učitavanjem poslije prekida veze ili povratka taba. Ne pušta se za porudžbine zatečene pri prvom otvaranju, za promjene statusa, ni dvaput za istu. Više porudžbina odjednom = jedan signal.
- „Zvuk nije aktivan“ se prikazuje kad god AudioContext nije u stanju running (i poslije osvježavanja stranice ili kad ga telefon uspava), ne samo prije prvog klika. Klik na dugme pusti kratak probni zvuk.
- Ne implementirati još isključivanje i jačinu (F055) ni zvuk poziva konobara (F097), ali omogućiti da se lako dodaju.
- Sitno iz F053: `useNow` računa Date.now() i na serveru i u browseru, pa tekst vremena može dati hydration upozorenje; popraviti.
- Testovi: unit za pravila kad se zvuk pušta, i e2e sa dva konteksta gdje je zaposleni na tabu „Stolovi“.
