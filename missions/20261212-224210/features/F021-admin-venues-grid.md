# F021: Kartice svih lokala i pretraga

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F020

## Assertion IDs covered
- AS-041: Superadmin vidi sve lokale kao kartice sa nazivom, statusom i datumom isteka probe.
- AS-042: Lokali koji čekaju odobrenje su izdvojeni i vidno označeni.
- AS-056: Superadmin može pretražiti lokale po nazivu.

## Draft scope
- Mreža kartica: naziv, status, datum isteka probe
- Izdvojena sekcija „Na čekanju“
- Pretraga po nazivu

## Files (approximate)
src/app/admin/page.tsx, src/components/admin/venue-card.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F021-clarification.md)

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
  - AS-041: Superadmin vidi sve lokale kao kartice sa nazivom, statusom i datumom isteka probe.
  - AS-042: Lokali koji čekaju odobrenje su izdvojeni i vidno označeni.
  - AS-056: Superadmin može pretražiti lokale po nazivu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (M2 UX)
AS-037: `/admin/lokali` sada vraća 404 za vlasnika/zaposlenog jer stranica još ne postoji. Kad nastane, test mora pokazati preusmjeravanje (ne 404) za vlasnika i zaposlenog.

## Napomena orkestratora (nakon F127)
Od F127 zaštićeni layouti (`admin`, `panel`, `osoblje`) rade redirect unutar `<Suspense>` (HTTP 200 + klijentski redirect umjesto 307). U testu za AS-037/AS-041 provjeriti i da HTML odgovor za vlasnika/zaposlenog/anonimnog NE sadrži podatke lokala (imena, emailove) — ne samo krajnji URL.
