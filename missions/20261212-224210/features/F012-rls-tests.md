# F012: Automatski testovi izolacije podataka

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F011

## Assertion IDs covered
- AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
- AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
- AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
- AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.
- AS-061: Gost ne može direktno promijeniti status porudžbine.
- AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
- AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## Draft scope
- Test sa dva lokala i nalozima vlasnika/zaposlenog
- Pokušaji čitanja i izmjene tuđih podataka moraju pasti
- Gost ne može čitati tuđe porudžbine ni mijenjati status

## Files (approximate)
tests/integration/rls.test.ts

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F012-clarification.md)

- Vrsta testa: Prema dijelu: integracioni/e2e/perf kako piše u nacrtu
- Podaci za test: Test sam pravi i briše svoje podatke (izolovano, prefiks test-)
- Gdje se pokreće: Lokalno protiv Supabase projekta + Vercel preview za e2e kad postoji
- Povremeno pucanje: Čekanje na stanje (expect.poll / auto-wait), bez fiksnih pauza
- Greške: Pad testa sa jasnom porukom i trace-om
- Prazno stanje: Test priprema minimalne podatke
- Opseg: Tačno tvrdnje dodijeljene ovom dijelu
- Trajanje: < 3 min
- Pristup: Test nalozi se prave preko admin API-ja i brišu
- Šta se dira: Samo tests/* i po potrebi npm skripte

### Follow-up decisions
- CI: Za sada lokalno; Vercel preview za e2e
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Integracioni testovi (Vitest) protiv Supabase projekta: kreiraju 2 test lokala + vlasnika + zaposlenog preko admin API-ja, brišu ih u afterAll.
- Provjere: čitanje/izmjena tuđih podataka vraća 0 redova ili grešku; anon ne čita tabele; gost ne mijenja status.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Sam test prolazi u lokalnom pokretanju — pokriva:
  - AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
  - AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
  - AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
  - AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.
  - AS-061: Gost ne može direktno promijeniti status porudžbine.
  - AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
  - AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
