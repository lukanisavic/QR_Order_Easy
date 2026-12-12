# F001 Razjašnjenje — Kostur Next.js projekta

_Napravljeno: 2026-12-13_  _Mode: full (svi odgovori = ★)_

## Runda A — 10 pitanja

**1. Gdje se pravi projekat?**
- (a) Direktno u folderu QR_Order_Easy (pored missions/)   ★ ← izabrano
- (b) Podfolder app/
- (c) Novi folder van misije
- (d) Podfolder web/

**2. Komanda za kostur?**
- (a) create-next-app@latest: TypeScript, Tailwind, ESLint, App Router, src/   ★ ← izabrano
- (b) Ručno
- (c) Šablon sa GitHub-a
- (d) Bez Tailwind-a

**3. Package manager?**
- (a) npm   ★ ← izabrano
- (b) pnpm
- (c) yarn
- (d) bun

**4. Početna ruta?**
- (a) „QR Order Easy — uskoro“   ★ ← izabrano
- (b) Podrazumijevana Next.js stranica
- (c) Prazna
- (d) Skica landinga

**5. Greške pri instalaciji?**
- (a) Popraviti verzije prema tech-decisions, ništa ne preskakati   ★ ← izabrano
- (b) --legacy-peer-deps
- (c) Starije verzije
- (d) Zaustaviti se

**6. npm skripte?**
- (a) dev, build, start, lint, typecheck, test, test:e2e   ★ ← izabrano
- (b) Samo dev/build/start
- (c) Sve osim testova
- (d) Svejedno

**7. TypeScript strogost?**
- (a) strict: true   ★ ← izabrano
- (b) strict bez noUncheckedIndexedAccess
- (c) strict + dodatno
- (d) bez strict

**8. Brzina?**
- (a) Nije bitna u kosturu (mjeri se u F089 menu-performance)   ★ ← izabrano
- (b) build < 60 s
- (c) početna < 1 s
- (d) Lighthouse 90+

**9. Pristup?**
- (a) Javno, bez zaštite (zaštita u F004/F016)   ★ ← izabrano
- (b) Lozinka
- (c) Samo lokalno
- (d) Svejedno

**10. Šta se dira?**
- (a) Samo novi fajlovi; .gitignore se dopunjava; missions/, .claude/, CLAUDE.md, README misije netaknuti   ★ ← izabrano
- (b) Zamijeniti README
- (c) Zamijeniti .gitignore
- (d) Svejedno

## Runda B — 5 dodatnih

**11. .gitignore?**
- (a) Spojiti: dodati .next/, next-env.d.ts, .vercel, coverage/, playwright-report/, test-results/   ★ ← izabrano
- (b) Poseban fajl
- (c) Samo misijin
- (d) Samo Next.js

**12. create-next-app u nepraznom folderu?**
- (a) Privremeni folder, pa prebaciti fajlove bez prepisivanja fajlova misije   ★ ← izabrano
- (b) Izmjestiti fajlove misije
- (c) Ručno pisati konfiguraciju
- (d) Podfolder

**13. TypeScript verzija?**
- (a) Fiksirati typescript@~6.0.3   ★ ← izabrano
- (b) TS 7
- (c) ^6
- (d) Svejedno

**14. Verzije u package.json?**
- (a) ^ + package-lock.json u gitu   ★ ← izabrano
- (b) Tačne verzije
- (c) ~
- (d) Bez lock fajla

**15. Node verzija?**
- (a) engines node >=24 + .nvmrc = 26   ★ ← izabrano
- (b) Samo .nvmrc
- (c) Ništa
- (d) Tačno 26.13.0

## Runda B — 5 „kad je gotovo“

**16. Glavni test**
- (a) npm run build prolazi + početna vraća 200   ★ ← izabrano
- (b) Unit
- (c) Playwright
- (d) Sve troje

**17. Test greške**
- (a) lint i typecheck bez grešaka   ★ ← izabrano
- (b) Pokvaren build pada
- (c) Nema
- (d) Ručno

**18. Ručna provjera**
- (a) npm run dev → localhost:3000 prikazuje „QR Order Easy — uskoro“   ★ ← izabrano
- (b) Demo
- (c) Logovi
- (d) Ništa

**19. Šta ne smije da se desi**
- (a) missions/, .claude/, CLAUDE.md, .env netaknuti; .env nije u gitu   ★ ← izabrano
- (b) Nijedan fajl izmijenjen
- (c) Snimak foldera
- (d) N/A

**20. Dokaz**
- (a) Izlaz build/lint/typecheck u handoff-u   ★ ← izabrano
- (b) Screenshot
- (c) Logovi
- (d) Sve
