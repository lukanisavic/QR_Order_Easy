# F055: Podešavanje zvuka i jačine

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 15 minutes
**Depends on:** F054

## Assertion IDs covered
- AS-126: Zaposleni može uključiti i isključiti zvuk obavještenja.
- AS-127: Zaposleni može podesiti jačinu zvuka i podešavanje ostaje zapamćeno na tom uređaju.

## Draft scope
- Uključi/isključi zvuk
- Klizač za jačinu, pamti se na uređaju

## Files (approximate)
src/components/staff/sound-settings.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F055-clarification.md)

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
  - AS-126: Zaposleni može uključiti i isključiti zvuk obavještenja.
  - AS-127: Zaposleni može podesiti jačinu zvuka i podešavanje ostaje zapamćeno na tom uređaju.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20, iz pregleda F054)
- src/lib/sound/engine.ts: `isActive()` gleda samo stanje AudioContext-a. Ako se zvučni fajl ne učita, panel kaže da je zvuk uključen a ništa se ne čuje. Aktivan = context running I zvuk učitan; inače prikazati da nije aktivan i dozvoliti ponovni pokušaj.
- Jačina preko jednog GainNode koji će koristiti i zvuk poziva konobara (F097). Promjena jačine pušta kratak probni zvuk (poslije puštanja klizača, ne neprekidno).
- Razlikovati tri stanja: zvuk radi; zaposleni ga je sam isključio (pamti se, jasno označeno); browser ga blokira (dugme „Uključi zvuk“). Isključen zvuk ostaje isključen poslije osvježavanja.
- Neispravna vrijednost u localStorage ili blokirano skladište ne smiju srušiti panel (podrazumijevano: uključen, puna ili visoka jačina).
