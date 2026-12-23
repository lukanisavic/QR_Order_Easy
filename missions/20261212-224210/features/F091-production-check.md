# F091: Završna provjera objave

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 15 minutes
**Depends on:** F090, F007, F006

## Assertion IDs covered
- AS-168: Aplikacija je objavljena na Vercel adresi i automatski se ponovo objavljuje nakon izmjene na glavnoj grani.
- AS-169: Build, lint i provjera tipova prolaze bez grešaka.
- AS-167: Greške na serveru i u browseru se bilježe u Sentry.

## Draft scope
- build, lint, typecheck i testovi prolaze
- Objava na Vercel i provjera da Sentry prima grešku

## Files (approximate)
README.md

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F091-clarification.md)

- Način podešavanja: Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija
- Gdje stoji konfiguracija: U korijenu projekta / src/lib prema File layout iz tech-decisions
- Tajni podaci: Samo iz .env; ništa tajno u kodu ni u gitu
- Šta kada nedostaje env varijabla: Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)
- Greške: Neočekivane greške u Sentry, korisniku razumljiva poruka
- Prazno stanje: N/A za podešavanje
- Provjera unosa: zod gdje postoji unos; tipovi strogo
- Brzina: Bez uticaja na brzinu stranica
- Pristup: Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke
- Šta se dira: Novi fajlovi ovog dijela (README.md) + package.json/.env.example po potrebi

### Follow-up decisions
- Verzije: Prema tech-decisions (provjereno 2026-12-12)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Komanda/test koji dokazuje da podešavanje radi (build + probni test) — pokriva:
  - AS-168: Aplikacija je objavljena na Vercel adresi i automatski se ponovo objavljuje nakon izmjene na glavnoj grani.
  - AS-169: Build, lint i provjera tipova prolaze bez grešaka.
  - AS-167: Greške na serveru i u browseru se bilježe u Sentry.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Dopuna orkestratora (nakon F112 PARTIAL) — AUTONOMNA ODLUKA
Živi dokazi za AS-167 (Sentry) i AS-168 (deploy smoke) rade se ovdje, pri objavi:
- `SENTRY_PROBE_TOKEN` generisati nasumično (orkestrator/worker), upisati u `.env` i u Vercel production env (Vercel CLI + `VERCEL_TOKEN` iz registra). Nikad ne ispisivati vrijednost.
- Sentry read token NIJE dostupan (samo DSN). Dokaz isporuke: probe vraća event ID-jeve i `Sentry.flush()` = true; korisnik na kraju potvrđuje u Sentry UI da su događaji stigli (kao potvrda e-pošte). Ne tražiti od korisnika nove tokene.
- Deploy smoke pokrenuti lokalno (`SMOKE=1 npm run test:smoke` prema produkcijskom URL-u), ne preko GitHub secrets — GITHUB_TOKEN se ne koristi.
- Demo lokal (F086): u produkciji postaviti DEMO_* env i jednom pokrenuti `npm run seed-demo` ako produkcija koristi drugu bazu; ako je ista baza, provjeriti da postoji.
- Prije objave: provjeriti da su NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR, kontakt i social env, RESEND/CONTACT env postavljeni u Vercel production (samo imena, ne vrijednosti).
