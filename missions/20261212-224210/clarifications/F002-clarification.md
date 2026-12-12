# F002 Razjašnjenje — shadcn/ui i narandžasto-tamna tema

_Napravljeno: 2026-12-13_  _Mode: partial-accept (runda A odgovorena, Q7 bez odgovora → ★; runda B = accept and continue → ★)_

## Runda A — 10 pitanja

**1. Uvođenje shadcn/ui?**
- (a) npx shadcn@latest init + add   ★ ← izabrano
- (b) Ručno kopiranje
- (c) Druga biblioteka
- (d) Bez biblioteke

**2. Zapis boja?**
- (a) CSS varijable u globals.css   ★ ← izabrano
- (b) Fiksne Tailwind boje
- (c) JS objekat teme
- (d) CSS po ekranu

**3. Gdje koja tema?**
- (a) Landing + paneli tamni/narandžasti; meni gosta svijetao u boji lokala   ★ ← izabrano
- (b) Sve tamno
- (c) Sve svijetlo
- (d) Korisnik bira

**4. Nijansa?**
- (a) #F97316 na tamnoj pozadini ~#0B0B0F   ★ ← izabrano
- (b) #EA580C
- (c) #F59E0B
- (d) Korisnik šalje boju

**5. Kontrast?**
- (a) Tamni tekst na narandžastim dugmadima   ★ ← izabrano
- (b) Bijeli tekst svuda
- (c) Bez provjere
- (d) Automatska provjera

**6. Font?**
- (a) Inter ili Geist preko next/font (latinica-ext + ćirilica)   ★ ← izabrano
- (b) Sistemski
- (c) Dva fonta
- (d) Korisnik bira

**7. Komponente odmah?**
- (a) button, input, label, card, dialog, dropdown-menu, sonner, badge, skeleton, sheet   ★ ← izabrano (bez odgovora → ★)
- (b) Samo button i input
- (c) Sve
- (d) Svaki dio dodaje svoje

**8. Brzina?**
- (a) Samo potrebne komponente, bez teških biblioteka   ★ ← izabrano
- (b) Nije bitno
- (c) Mjerenje veličine paketa
- (d) Lighthouse odmah

**9. Pristup?**
- (a) N/A — tema važi za sve   ★ ← izabrano

**10. Šta se dira?**
- (a) globals.css, components.json, src/components/ui/*, src/lib/utils.ts   ★ ← izabrano
- (b) I layout svih stranica
- (c) I početna
- (d) Svejedno

## Runda B — 5 dodatnih

**11. Boja lokala na meniju?**
- (a) --primary se prepisuje na stranici menija bojom iz baze   ★ ← izabrano
- (b) CSS fajl po lokalu
- (c) Dinamičke Tailwind klase
- (d) Kasnije

**12. Dvije teme?**
- (a) Jedan globals.css sa .theme-dark i .theme-guest   ★ ← izabrano
- (b) Dva CSS fajla
- (c) Samo tamna sada
- (d) next-themes

**13. Zaobljenost?**
- (a) radius ~12px, mekane sjenke   ★ ← izabrano
- (b) Oštro
- (c) Jako zaobljeno
- (d) Svejedno

**14. Animacije?**
- (a) tw-animate-css   ★ ← izabrano
- (b) Bez
- (c) Motion
- (d) Svejedno

**15. Probna stranica?**
- (a) /dev/tema samo u razvoju   ★ ← izabrano
- (b) Bez
- (c) Storybook
- (d) Na početnoj

## Runda B — 5 „kad je gotovo“

**16. Glavni test**
- (a) Unit: komponente se renderuju, dugme ima klasu glavne boje   ★ ← izabrano
- (b) Playwright
- (c) Samo build
- (d) Sve troje

**17. Test greške**
- (a) lint, typecheck, build prolaze   ★ ← izabrano
- (b) Snapshot
- (c) Nema
- (d) Ručno

**18. Ručna provjera**
- (a) /dev/tema: tamna pozadina, narandžasta dugmad, .theme-guest svijetla   ★ ← izabrano
- (b) Demo
- (c) Logovi
- (d) Ništa

**19. Šta ne smije**
- (a) /dev/tema vraća 404 u produkciji   ★ ← izabrano
- (b) Druge stranice netaknute
- (c) Snapshot
- (d) N/A

**20. Dokaz**
- (a) Izlaz testova + screenshot /dev/tema   ★ ← izabrano
- (b) Screenshot
- (c) Testovi
- (d) Sve
