# F003: Vitest, pokrivenost i Playwright

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-165: Automatski testovi pokrivaju najmanje 90% linija koda (izvještaj o pokrivenosti).

## Draft scope
- Vitest + @vitest/coverage-v8 sa pragom 90% linija
- Testing Library za React komponente
- Playwright konfiguracija i jedan prazan e2e test

## Files (approximate)
vitest.config.ts, playwright.config.ts, tests/unit/, tests/e2e/

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F003-clarification.md)

- Način podešavanja: Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija
- Gdje stoji konfiguracija: U korijenu projekta / src/lib prema File layout iz tech-decisions
- Tajni podaci: Samo iz .env; ništa tajno u kodu ni u gitu
- Šta kada nedostaje env varijabla: Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)
- Greške: Neočekivane greške u Sentry, korisniku razumljiva poruka
- Prazno stanje: N/A za podešavanje
- Provjera unosa: zod gdje postoji unos; tipovi strogo
- Brzina: Bez uticaja na brzinu stranica
- Pristup: Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke
- Šta se dira: Novi fajlovi ovog dijela (vitest.config.ts) + package.json/.env.example po potrebi

### Follow-up decisions
- Verzije: Prema tech-decisions (provjereno 2026-12-12)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Vitest 5 + @vitest/coverage-v8, prag 90% (linije, funkcije, grane), isključeno: src/components/ui/*, konfiguracije, *.d.ts.
- jsdom + Testing Library; jedan probni test.
- Playwright projekti: Desktop Chromium + Pixel 7; retries 1 samo na CI; baseURL iz PLAYWRIGHT_BASE_URL ili http://localhost:3000; webServer = npm run dev.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Komanda/test koji dokazuje da podešavanje radi (build + probni test) — pokriva:
  - AS-165: Automatski testovi pokrivaju najmanje 90% linija koda (izvještaj o pokrivenosti).
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
