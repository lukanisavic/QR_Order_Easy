# F088: E2E: registracija, odobrenje, isključivanje

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 45 minutes
**Depends on:** F023, F013

## Assertion IDs covered
- AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
- AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
- AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.

## Draft scope
- Registracija → na čekanju → odobrenje → panel
- Isključen lokal: meni ne prima porudžbine
- Deaktiviran QR

## Files (approximate)
tests/e2e/admin.spec.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F088-clarification.md)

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
  - AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
  - AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
  - AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (M3 scrutiny #1, AS-048)
Razriješiti originalni token stola kroz rutu za goste prije isključivanja, tokom isključenja (poruka, bez menija) i poslije ponovnog uključivanja (isti meni). AS-048 se tek tada smatra potpuno dokazanim.
