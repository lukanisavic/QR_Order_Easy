# Handoff: F210 — Zajednički stil, font i SVG logo

## Status
COMPLETE

## Assertions covered
AS-192: PASS — `tests/unit/AS-192-logo.test.tsx`: logo je SVG (uglovi, tri QR oznake, poklopac, naziv), u zaglavlju početne i sva tri panela, favicon isti znak. Snimljeno u pregledniku na 375/768/1280. Puni prolaz kroz sve stranice panela završavaju F218–F220.
AS-021: PASS — ikonice početne i logo su ručno crtani inline SVG; provjera uvoza biblioteka sada obuhvata i `src/components/brand`.

## Files changed
src/app/globals.css
src/app/layout.tsx
src/app/fonts/outfit.woff2 (novo)
src/app/fonts/OFL-Outfit.txt (novo)
src/app/fonts/README.md
src/app/fonts/inter-sr.woff2 (obrisan)
src/app/favicon.ico
src/app/icon.svg (novo)
src/app/apple-icon.png (novo)
src/app/dev/tema/page.tsx
src/components/brand/logo.tsx (novo)
src/components/landing/landing-header.tsx
src/components/panel/language-switch.tsx
tests/unit/AS-192-logo.test.tsx (novo)
tests/helpers/woff2-cmap.ts (novo)
tests/unit/AS-020.test.tsx
tests/unit/AS-021-landing-icons.test.tsx
tests/unit/AS-119-guest-menu-loading.test.tsx
tests/unit/AS-165-app.test.tsx
missions/20261212-224210/handoffs/evidence/F210-*.png
missions/20261212-224210/handoffs/F210-handoff.md

## Commands run
`npm test` podijeljeno: 230 offline fajlova (`--fileParallelism --maxWorkers=3`) i 59 živih (serijski, tri dijela), pa `--merge-reports --coverage` (0) — 288 fajlova prošlo, 1 preskočen; 2154 testa prošlo, 2 preskočena; pokrivenost 95,59 / 93,03 / 94,19 / 96,6 %
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0), `npm run build` (0)
`npx next start -p 3210` + Playwright skripta za snimke (0) — nema horizontalnog skrolovanja ni na jednoj snimljenoj stranici, nema zahtjeva ka Google-u, `/icon.svg`, `/favicon.ico`, `/apple-icon.png` vraćaju 200; test lokal i 3 test naloga obrisani (0 grešaka). Server zatim ugašen.
`git push origin main` (0); GitHub REST API na 11fbb11: CI success (verify + e2e), Deploy smoke success, Perf (LCP) success; `/api/version` = 11fbb113f7b5dfc8f4cf098d8cdb029102fc4009
MCP `execute_sql` (samo čitanje, na kraju): 1 lokal (Caffe Bar Demo), 3 naloga, 3 profila, 0 fajlova, 0 poruka

## Decisions made
- Outfit iz zvaničnog `google/fonts` repozitorija; varijabilni 400–800, podskup Latin-1 + čćžšđ + interpunkcija + € (35 KB). Zamjenjuje Inter i `inter-sr` (zajedno oko 52 KB). `preload: false`, `display: swap`.
- Font i na meniju gosta: LCP se nije pogoršao. Hladni uzorci (ms), prije (99c0bef) -> poslije (11fbb11): 2736->2604, 2636->2608, 2788->2764, 2084->2016, 2136->2040, 2636->2604, 2628->2036. Throttling i budžet nisu dirani.
- `.theme-guest` ima nove bež/braon tokene, ali se i dalje NE primjenjuje na `/m/<token>` (nije se primjenjivala ni prije); meni ostaje taman do F216/F217. Vidljivo u F210 je samo ono što navodi Dodatak orkestratora: logo, favicon, Outfit.
- Favicon: znak iz logoa (bijeli, narandžasti uglovi) na tamnoplavoj pločici; .ico 16/32/48, icon.svg, apple-icon 180. Na 16 px su QR tačkice mutne, uglovi i poklopac se prepoznaju.
- Fokus prsten svijetle teme je #B86A00 (narandžasta #F2A01E nema 3:1 na svijetlosivoj). „Easy“ na svijetlom je #D97F00 kao u odobrenom logu (logotip je izuzet od pravila kontrasta).
- Izmijenjeni postojeći testovi (samo zbog namjerne promjene izgleda): `AS-020` (pozadina teme gosta #fafaf9 -> #f3f1ea); `AS-119-guest-menu-loading` (dva testa o fontu: sada Outfit, bez preload-a, lokalni fajl < 40 KB, a glifovi čćžšđ i € se provjeravaju u samom .woff2, ne samo unicode-range); `AS-165-app` (mock fonta); `AS-021` (skenira i `components/brand`, novi test za logo). Provjere ponašanja nisu slabljene.

## Out-of-scope work needed
- Zaglavlje početne na 375 px prelama se u tri reda (logo / Prijava i Registracija / jezik); bilo je tako i prije (dugmad ne stanu u red). Rješava F211 (dugme menija i jedno dugme jezika).
- Dugmad u panelima i na meniju gosta manja od 44 px (npr. „Meni“ u panelu vlasnika, „Dodaj“, „Odjavi se“) nisu dirana; rješavaju feature-i redizajna tih ekrana (F216–F220).
- `Toaster` je i dalje prisilno taman (`theme="dark"` u `components/ui/sonner.tsx`, test `AS_020_toaster_is_forced_dark`); uskladiti kad paneli pređu na svijetlu temu (F218–F220).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: tokeni menija gosta su definisani, ali ne i uključeni na meniju (uključuju ih F216/F217), da nijedan ekran ne bude napola prebačen.
AUTONOMOUS_DECISION: `dev/tema` pregled dobio je i karticu „Tema brenda“ (samo u razvoju).
AUTONOMOUS_DECISION: e2e nisam pokretao lokalno; prošao je u CI-u. Za snimke sam koristio privremeni test lokal i naloge (uključujući privremenog superadmina) i obrisao ih po id-u; superadmin snimci su isječeni na zaglavlje.

## Notes for the next worker
- Svijetla tema: klasa `.theme-brand` (globals.css). Staviti je na omotač stranice; ona sama postavlja pozadinu i boju slova, a `dark:` varijante se unutar nje ne primjenjuju.
- Portali (dijalozi, padajući meniji, toast) idu u `body`, koji je i dalje `theme-dark`: pri prebacivanju stranice dati temu i sadržaju portala ili je postaviti na `body`.
- Tokeni teme: `background` #eff1f5, `foreground` #0e1726, `card` #fff, `primary` #f2a01e / `primary-foreground` #0e1726, `muted-foreground` #4a5568, `border` #c9d0db, `input` #8c96a8, `ring` #b86a00, `sidebar` #0e1726 / `sidebar-primary` #f2a01e / `sidebar-accent` #26344e.
- Stalne boje (u svakoj temi): `brand-bg`, `brand-navy`, `brand-navy-soft`, `brand-navy-muted` (#d5dbe6, tekst na tamnoplavom), `brand-orange`, `brand-orange-strong` (#b86a00), `brand-link` (#8a5200), `brand-line` (#d3d8e1) — npr. `bg-brand-navy`, `text-brand-link`.
- Tema gosta: `.theme-guest` (bež #f3f1ea, braon #3b2015, sporedni tekst #6b5446, kartica #fffdf8, border #ddd6c5).
- `Logo` (`@/components/brand/logo`): `variant?: "light" | "dark"` (podrazumijevano "light" = za svijetlu pozadinu; "dark" = za tamnu), `size?: number` (znak u px, podrazumijevano 50; slova se računaju), `className?`. `LogoMark` je samo znak. Kad stranica pređe na svijetlu temu, promijeniti `variant` u `landing-header.tsx` i `panel/language-switch.tsx` (sada "dark"; paneli `size={42}`). Testovi `AS-192` očekuju `data-variant="dark"` na početnoj.
- Promjena putanja u logu traži i novi `icon.svg` / `favicon.ico` / `apple-icon.png` (test uspoređuje putanje).
- Font: `--font-outfit`, `font-sans` ga već koristi; debljine 400–800.
