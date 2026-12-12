# F089: Brzina menija za gosta

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 30 minutes
**Depends on:** F045

## Assertion IDs covered
- AS-119: Meni se na simuliranoj mobilnoj 4G vezi učitava za manje od 3 sekunde (Largest Contentful Paint < 3 s).

## Draft scope
- Optimizacija slika (next/image), minimalan JS na meniju
- Lighthouse mobilno mjerenje, LCP < 3 s

## Files (approximate)
src/app/m/[token]/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F089-clarification.md)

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
- Server-rendered meni, slike kategorija preko next/image (sizes, lazy), bez Motion/recharts na ruti /m/*.
- Lighthouse mobile (simulirani 4G) u Playwright ili lighthouse CLI: LCP < 3 s.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Sam test prolazi u lokalnom pokretanju — pokriva:
  - AS-119: Meni se na simuliranoj mobilnoj 4G vezi učitava za manje od 3 sekunde (Largest Contentful Paint < 3 s).
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
