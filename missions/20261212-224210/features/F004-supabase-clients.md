# F004: Supabase klijenti i proxy za sesiju

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.

## Draft scope
- @supabase/supabase-js + @supabase/ssr: browser, server i admin (secret key) klijent
- proxy.ts osvježava sesiju i štiti /admin, /panel, /osoblje
- Supabase CLI kao dev zavisnost, supabase/ folder za migracije
- .env.example sa novim ključevima (publishable/secret)

## Files (approximate)
src/lib/supabase/*, src/proxy.ts, supabase/config.toml, .env.example

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F004-clarification.md)

- Način podešavanja: Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija
- Gdje stoji konfiguracija: U korijenu projekta / src/lib prema File layout iz tech-decisions
- Tajni podaci: Samo iz .env; ništa tajno u kodu ni u gitu
- Šta kada nedostaje env varijabla: Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)
- Greške: Neočekivane greške u Sentry, korisniku razumljiva poruka
- Prazno stanje: N/A za podešavanje
- Provjera unosa: zod gdje postoji unos; tipovi strogo
- Brzina: Bez uticaja na brzinu stranica
- Pristup: Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke
- Šta se dira: Novi fajlovi ovog dijela (src/lib/supabase/*) + package.json/.env.example po potrebi

### Follow-up decisions
- Verzije: Prema tech-decisions (provjereno 2026-12-12)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Tri klijenta: browser (publishable), server (kolačići preko @supabase/ssr), admin (SUPABASE_SECRET_KEY, `import 'server-only'`).
- `src/proxy.ts` (Next 16) osvježava sesiju i preusmjerava neprijavljene sa /admin, /panel, /osoblje na /prijava.
- Supabase CLI kao devDependency; `supabase/config.toml`; skripta `db:types` = supabase gen types --project-id $SUPABASE_PROJECT_REF.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Komanda/test koji dokazuje da podešavanje radi (build + probni test) — pokriva:
  - AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
