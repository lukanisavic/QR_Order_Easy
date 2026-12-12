# F087: E2E: gost → osoblje → posluženo

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 45 minutes
**Depends on:** F062, F048

## Assertion IDs covered
- AS-166: Automatski test kroz browser prolazi cijeli tok: gost poruči → zaposleni prihvati → status ide do Posluženo → gost vidi Posluženo.

## Draft scope
- Playwright test sa dva browser konteksta (gost i zaposleni)
- Provjera statusa uživo kod gosta

## Files (approximate)
tests/e2e/order-flow.spec.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F087-clarification.md)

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
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Sam test prolazi u lokalnom pokretanju — pokriva:
  - AS-166: Automatski test kroz browser prolazi cijeli tok: gost poruči → zaposleni prihvati → status ide do Posluženo → gost vidi Posluženo.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
