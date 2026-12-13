# F037: PDF svih QR kodova za štampu

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F035

## Assertion IDs covered
- AS-090: Vlasnik može preuzeti PDF sa QR kodovima svih aktivnih stolova; svaka kartica ima naziv stola, tekst „Skeniraj i poruči“ i QR kod.
- AS-091: Vlasnik može izmijeniti tekst kartice (podrazumijevano „Skeniraj i poruči“) prije preuzimanja PDF-a.

## Draft scope
- pdf-lib: kartice (naziv stola, tekst, QR) u mreži na A4
- Polje za izmjenu teksta kartice (podrazumijevano „Skeniraj i poruči“)
- Samo aktivni stolovi
- Ugrađen font sa našim slovima (č, ć, š, ž, đ)

## Files (approximate)
src/lib/qr/pdf.ts, src/app/panel/stolovi/pdf/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F037-clarification.md)

- Način: Server Action ili Postgres RPC sa zod provjerom; logika u src/lib (testabilna)
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Ugovor (rezultat): { ok: true, data } | { ok: false, error: ključ prevoda }
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Akcija < 500 ms (p95), ekran < 2 s
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Logovanje: Bez ličnih podataka u logovima; greške u Sentry
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- pdf-lib + @pdf-lib/fontkit, ugrađen Noto Sans (č, ć, š, ž, đ).
- Raspored i sadržaj kartice prema funkcionalnim odlukama.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-090: Vlasnik može preuzeti PDF sa QR kodovima svih aktivnih stolova; svaka kartica ima naziv stola, tekst „Skeniraj i poruči“ i QR kod.
  - AS-091: Vlasnik može izmijeniti tekst kartice (podrazumijevano „Skeniraj i poruči“) prije preuzimanja PDF-a.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.
