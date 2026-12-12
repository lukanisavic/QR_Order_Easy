# F088 Razjašnjenje — E2E: registracija, odobrenje, isključivanje

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Vrsta testa**
- (a) Prema dijelu: integracioni/e2e/perf kako piše u nacrtu   ★ ← izabrano
- (b) Samo unit
- (c) Ručno
- (d) Svejedno

**2. Podaci za test**
- (a) Test sam pravi i briše svoje podatke (izolovano, prefiks test-)   ★ ← izabrano
- (b) Koristi demo lokal
- (c) Ručno pripremljeni
- (d) Svejedno

**3. Gdje se pokreće**
- (a) Lokalno protiv Supabase projekta + Vercel preview za e2e kad postoji   ★ ← izabrano
- (b) Samo lokalno
- (c) Samo CI
- (d) Svejedno

**4. Povremeno pucanje**
- (a) Čekanje na stanje (expect.poll / auto-wait), bez fiksnih pauza   ★ ← izabrano
- (b) sleep pauze
- (c) Ponavljanje 3x
- (d) Svejedno

**5. Greške**
- (a) Pad testa sa jasnom porukom i trace-om   ★ ← izabrano
- (b) Samo log
- (c) Ignorisati
- (d) Svejedno

**6. Prazno stanje**
- (a) Test priprema minimalne podatke   ★ ← izabrano
- (b) Pretpostavlja postojeće
- (c) Svejedno
- (d) N/A

**7. Opseg**
- (a) Tačno tvrdnje dodijeljene ovom dijelu   ★ ← izabrano
- (b) Sve tvrdnje
- (c) Samo srećan put
- (d) Svejedno

**8. Trajanje**
- (a) < 3 min   ★ ← izabrano
- (b) < 30 s
- (c) Nije bitno
- (d) < 10 min

**9. Pristup**
- (a) Test nalozi se prave preko admin API-ja i brišu   ★ ← izabrano
- (b) Stvarni nalozi
- (c) Svejedno
- (d) N/A

**10. Šta se dira**
- (a) Samo tests/* i po potrebi npm skripte   ★ ← izabrano
- (b) I kod aplikacije (ispravke grešaka idu kao follow-up)
- (c) Svejedno
- (d) N/A

## Runda B — 5 dodatnih

**11. CI**
- (a) Za sada lokalno; Vercel preview za e2e   ★ ← izabrano
- (b) GitHub Actions odmah
- (c) Bez
- (d) Svejedno

**12. Imenovanje**
- (a) Kod engleski, rute/tekstovi srpski (Conventions)   ★ ← izabrano
- (b) Sve srpski
- (c) Sve engleski
- (d) Svejedno

**13. Testabilnost**
- (a) Logika izdvojena u src/lib čiste funkcije   ★ ← izabrano
- (b) Logika u komponentama
- (c) Svejedno
- (d) N/A

**14. Pristupačnost**
- (a) Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)   ★ ← izabrano
- (b) Puni WCAG AA
- (c) Ništa
- (d) Svejedno

**15. Commit**
- (a) Jedan commit `F<NNN>: <naslov>` na kraju   ★ ← izabrano
- (b) Više manjih commit-ova
- (c) Bez commit-a
- (d) Svejedno

## Runda B — 5 „kad je gotovo“

**16. Glavni test (uspjeh)**
- (a) Sam test prolazi u lokalnom pokretanju   ★ ← izabrano
- (b) Unit
- (c) Ručno
- (d) Sve troje

**17. Test greške**
- (a) Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)   ★ ← izabrano
- (b) Jedan opšti test greške
- (c) Nema
- (d) Ručno

**18. Ručna provjera**
- (a) Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru   ★ ← izabrano
- (b) Demo korisniku
- (c) Pregled logova
- (d) Ništa

**19. Šta ne smije da se desi**
- (a) Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena   ★ ← izabrano
- (b) Snapshot
- (c) Samo ručno
- (d) N/A

**20. Dokaz**
- (a) Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u   ★ ← izabrano
- (b) Samo screenshot
- (c) Samo logovi
- (d) Ništa
