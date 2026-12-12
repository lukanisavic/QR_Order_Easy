# F015: Prijava korisničkim imenom ili emailom

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F013

## Assertion IDs covered
- AS-030: Korisnik se može prijaviti korisničkim imenom i lozinkom.
- AS-031: Vlasnik i superadmin se mogu prijaviti emailom i lozinkom.
- AS-032: Prijava sa pogrešnim podacima prikazuje istu opštu poruku greške bez obzira da li korisnik postoji.

## Draft scope
- Jedno polje „Korisničko ime ili email“ + lozinka
- Server pronalazi email po korisničkom imenu (i za zaposlene sa internom adresom)
- Ista opšta poruka za svaku grešku

## Files (approximate)
src/app/(auth)/prijava/*, src/lib/auth/login.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F015-clarification.md)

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
- Polje „Korisničko ime ili email“: ako sadrži @ → email, inače server pronalazi email po username (admin klijent) i radi signInWithPassword.
- Opšta poruka „Pogrešno korisničko ime/email ili lozinka“ za svaku grešku.
- Zaposleni imaju internu adresu <username>@staff.qr-order-easy.invalid koju nikad ne vide.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-030: Korisnik se može prijaviti korisničkim imenom i lozinkom.
  - AS-031: Vlasnik i superadmin se mogu prijaviti emailom i lozinkom.
  - AS-032: Prijava sa pogrešnim podacima prikazuje istu opštu poruku greške bez obzira da li korisnik postoji.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
