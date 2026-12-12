# F081: Kontakt forma i čuvanje poruka

**Milestone:** M8 — Landing stranica
**Estimated worker time:** 30 minutes
**Depends on:** F074, F011

## Assertion IDs covered
- AS-013: Popunjena kontakt forma se šalje i korisniku se prikazuje poruka potvrde.
- AS-014: Kontakt forma sa praznim obaveznim poljem se ne šalje i prikazuje poruku greške uz to polje.
- AS-016: Poslata kontakt poruka se čuva u bazi i vidljiva je superadminu čak i kada slanje emaila ne uspije.

## Draft scope
- Polja: ime, email ili telefon, poruka (zod)
- Poruka se upisuje u bazu (tabela kontakt poruka)
- Potvrda korisniku

## Files (approximate)
src/components/landing/contact-form.tsx, src/app/(marketing)/actions.ts, supabase/migrations/*_contact.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F081-clarification.md)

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
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-013: Popunjena kontakt forma se šalje i korisniku se prikazuje poruka potvrde.
  - AS-014: Kontakt forma sa praznim obaveznim poljem se ne šalje i prikazuje poruku greške uz to polje.
  - AS-016: Poslata kontakt poruka se čuva u bazi i vidljiva je superadminu čak i kada slanje emaila ne uspije.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
