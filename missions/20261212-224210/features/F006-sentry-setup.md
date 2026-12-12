# F006: Praćenje grešaka (Sentry)

**Milestone:** M1 — Temelj
**Estimated worker time:** 15 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-167: Greške na serveru i u browseru se bilježe u Sentry.

## Draft scope
- @sentry/nextjs za server i browser
- DSN iz .env, isključeno kada DSN nije postavljen
- Probna ruta koja baca grešku (samo u razvoju)

## Files (approximate)
sentry.*.config.ts, src/instrumentation.ts, next.config.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F006-clarification.md)

- Način podešavanja: Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija
- Gdje stoji konfiguracija: U korijenu projekta / src/lib prema File layout iz tech-decisions
- Tajni podaci: Samo iz .env; ništa tajno u kodu ni u gitu
- Šta kada nedostaje env varijabla: Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)
- Greške: Neočekivane greške u Sentry, korisniku razumljiva poruka
- Prazno stanje: N/A za podešavanje
- Provjera unosa: zod gdje postoji unos; tipovi strogo
- Brzina: Bez uticaja na brzinu stranica
- Pristup: Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke
- Šta se dira: Novi fajlovi ovog dijela (sentry.*.config.ts) + package.json/.env.example po potrebi

### Follow-up decisions
- Verzije: Prema tech-decisions (provjereno 2026-12-12)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- @sentry/nextjs; inicijalizacija samo kada je NEXT_PUBLIC_SENTRY_DSN postavljen.
- tracesSampleRate 0.1; bez Session Replay (privatnost, besplatni plan).
- Ruta /dev/sentry-test samo u razvoju.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Komanda/test koji dokazuje da podešavanje radi (build + probni test) — pokriva:
  - AS-167: Greške na serveru i u browseru se bilježe u Sentry.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
