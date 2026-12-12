# F013: Registracija vlasnika

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F011, F002, F005

## Assertion IDs covered
- AS-024: Forma za registraciju traži korisničko ime, email, lozinku i naziv lokala, i ništa više.
- AS-025: Registracija sa korisničkim imenom koje već postoji na platformi se odbija sa porukom.
- AS-026: Registracija sa emailom koji već postoji se odbija sa porukom.
- AS-027: Registracija sa lozinkom kraćom od 8 znakova se odbija sa porukom.
- AS-028: Nakon registracije nalog ne traži potvrdu emaila.

## Draft scope
- Forma: korisničko ime, email, lozinka, naziv lokala (zod validacija)
- Server action kreira korisnika bez potvrde emaila i lokal (sa unesenim nazivom) sa statusom „na čekanju“
- Poruke za zauzeto ime/email i kratku lozinku

## Files (approximate)
src/app/(auth)/registracija/*, src/lib/auth/*

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F013-clarification.md)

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
- Server action: zod (username ^[a-z0-9._]{3,30}$, email, lozinka ≥8, naziv lokala 2–60) → admin.createUser({ email_confirm: true }) → insert venue (status pending) + profile (owner). Ako upis lokala padne, briše se kreirani korisnik.
- Nakon registracije automatska prijava i preusmjerenje na /na-cekanju.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-024: Forma za registraciju traži korisničko ime, email, lozinku i naziv lokala, i ništa više.
  - AS-025: Registracija sa korisničkim imenom koje već postoji na platformi se odbija sa porukom.
  - AS-026: Registracija sa emailom koji već postoji se odbija sa porukom.
  - AS-027: Registracija sa lozinkom kraćom od 8 znakova se odbija sa porukom.
  - AS-028: Nakon registracije nalog ne traži potvrdu emaila.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
