# Handoff: F220 — Superadmin, prijava i pomoćne stranice: novi izgled

## Status
COMPLETE

Kod 1bbc4f9 je na main i na produkciji (`/api/version` = 1bbc4f9). CI (verify + e2e), Deploy smoke i Perf (LCP) na 1bbc4f9: success.

## Assertions covered
AS-207: PASS — superadmin (pregled, novi lokal, nova lozinka, meni lokala, statistika, poruke, nalog, svi dijalozi) u svijetlom izgledu sa tamnoplavom navigacijom i narandžastim naglaskom; prijava, registracija, na čekanju, odbijen, isključen, 404 i greške svijetle; tamne teme više nema nigdje (unit F220 i AS-020, snimci, bez JavaScripta tijelo svijetlo od prvog prikaza, meni gosta bež).
AS-192: PASS — svaki superadmin ekran i svaka javna stranica imaju tačno jedan SVG logo (unit F220, F210, snimci). Meni gosta i njegove stranice grešaka po dizajnu nose logo lokala, ne platforme.

## Files changed
messages/sr.json, messages/en.json
src/app/(auth)/na-cekanju/content.tsx, prijava/{content,login-form}.tsx, registracija/{page,register-form}.tsx
src/app/admin/{layout-content,page}.tsx, admin/poruke/page.tsx
src/app/admin/lokali/[id]/page.tsx, [id]/meni/page.tsx, [id]/lozinka/{loading,page,reset-password-form}.tsx, lokali/novi/{page,create-venue-form}.tsx
src/app/{layout,not-found,global-error}.tsx, globals.css, dev/tema/page.tsx, iskljucen/content.tsx, odbijen/content.tsx, nalog/{content,password-form}.tsx
src/components/admin/{admin-frame,admin-nav}.tsx (novo), {contact-message-actions,contact-messages-section,global-stats,trial-expiring,venue-actions,venue-card,venue-menu-section,venue-plan-actions,venue-stats-section,venues-section}.tsx
src/components/brand/public-shell.tsx (novo)
src/components/panel/file-picker.tsx (novo), {categories-manager,language-switch,owner-frame,products-manager,products-section,ui,venue-settings-form}.tsx|ts
src/components/staff/staff-frame.tsx, staff/body-theme.tsx (obrisan)
src/components/ui/{badge,button,dialog,dropdown-menu,input,sonner}.tsx
src/config/site.ts, src/lib/email/env-check.ts, src/lib/venue/settings.ts
tests/unit/AS-207-AS-192-F220-light-pages.test.tsx (novo); tests/unit/{AS-017-social-buttons,AS-020,AS-037-superadmin-account,AS-039-disabled-gate,AS-165-app,AS-207-AS-122-AS-129-F218-staff-look,AS-207-AS-192-AS-186-F219-owner-look}.test.tsx; tests/smoke/deploy.test.ts
missions/20261212-224210/handoffs/evidence/F220-*.png (78)

## Commands run
`npm test` podijeljeno (vitest): offline (`--fileParallelism --maxWorkers=3`, živi izuzeti) 243 fajla / 1980 testova (0); 60 živih serijski (`--no-file-parallelism`) 59 prošlo, 1 preskočen, 347 testova (0); `--merge-reports --coverage` (0): 302 fajla prošla, 1 preskočen, 2327 testova prošlo, 2 preskočena; pokrivenost 95,79 / 92,71 / 94,95 / 96,93 %
`npm run lint` (0; 10 upozorenja samo iz generisanih `.vitest` izvještaja), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test AS-024 AS-029 AS-034 AS-037 AS-039 AS-040 AS-041 AS-043 AS-046 AS-050 AS-161 AS-162 AS-067 AS-119 AS-155 AS-182 AS-198 --workers=1 --project=desktop-chromium` na `next start -p 3000` sa praznim Resend varijablama (0): 23/23. Prepisani stari dokazni snimci (F088) vraćeni.
Privremene skripte za snimke van repoa (375/768/1280, dijalozi 375/1280, greške, prazno stanje, fokus, engleski, bez JavaScripta) (0): bez vodoravnog skrola, bez meta ispod 44 px, bez grešaka u konzoli; test podaci obrisani po id-u u `finally` (fail: [])
Provjera produkcije (Playwright, samo čitanje): `/`, `/prijava`, `/registracija`, `/admin`, 404 svijetlosivo, `/m/<nepostojeći>` bež, bez grešaka
`git push origin main` (0): 1bbc4f9
MCP `execute_sql` (samo čitanje, na kraju): 3 lokala (Caffe Bar Demo + dva ranija ostatka), 3 naloga, 3 profila, 0 poruka, 0 fajlova

## Decisions made
- Svijetla tema je klasa `theme-brand` na `body` u korijenskom layoutu (prvi prikaz, i bez JS). `BodyTheme` je zato obrisan: njegovo uklanjanje klase pri odlasku sa ekrana skinulo bi i temu iz layouta. `.theme-dark` i tamni tokeni su obrisani; `:root` drži samo radijus i `color-scheme: light`.
- `@custom-variant dark` je zadržan (samo klasa `.dark`, koja se nigdje ne postavlja) da `dark:` klase nikad ne slijede postavku sistema; `dark:` klase su uklonjene iz `components/ui`.
- Meni gosta: postojeće `body:has(.theme-guest)` drži bež od prvog prikaza; LCP budžet i throttling nisu dirani (Perf zelen).
- Superadmin okvir: bočna traka od 236 px sa četiri stavke (iste kao do sada), na telefonu dva reda pod zaglavljem (bez dugmeta „Meni“, jer su samo četiri). `/nalog` superadmina je sada u tom okviru. „Odjavi se“ ostaje na dnu Pregleda.
- Kartica lokala: status je riječ u obojenoj oznaci; na čekanju i nepročitana poruka imaju narandžasti obrub.
- Javne stranice: `PublicShell` (logo, bijela kartica sa narandžastom gornjom ivicom). Logo je link na početnu samo na prijavi i registraciji. Prekidač jezika nije dodat (samo izgled).
- global-error nema stilove aplikacije (zamjenjuje layout), pa nosi sopstvene inline stilove.
- Dodaci: X u dijalozima „Zatvori“/„Close“ (`Dialog.close`); `FilePicker` za sliku kategorije i logo (polje ostaje u redu tabulatora); paleta i primjer boje `#f2a534`; proizvodi pokazuju Piće/Hrana u spisku i kao `optgroup` u izboru; Viber uklonjen (`viberLink`, `viberUrl`).
- Obavijesti na telefonu se podižu iznad donje trake samo u panelima osoblja i vlasnika.
- Na snimku `/iskljucen` javni email i telefon platforme su u pregledniku zamijenjeni primjerima (repo je javan).
- Izmijenjeni postojeći testovi, samo zbog namjerne promjene: `AS-020` (umjesto tamne teme provjerava da je nema, Toaster je svijetao, `dark` varijanta samo klasa); `AS-165` i smoke `AS_168_not_found` (theme-brand); `AS-039` i `AS-017` (bez Vibera); F218 i F219 (temu na body daje layout, ne okvir); `AS-037` (mock `usePathname`). Provjere pristupa i curenja nisu slabljene.

## Out-of-scope work needed
- `components/ui/sheet.tsx` i `dropdown-menu.tsx` se nigdje ne koriste (sheet i dalje ima engleski „Close“); mogu se obrisati u čišćenju.
- `viberLink` je uklonjen, ali README/.env opisi u `missions/.../connections/mcp-registry.md` i dalje spominju Viber (dokument misije).
- Dva ranija test lokala (0d5c1324-282a-4721-a7f7-c0090157985f, b3d52780-65bc-4893-829b-be4bad196d98) čekaju potvrdu korisnika.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: dijalozi su snimljeni na 375 i 1280 px (stranice na sve tri širine).
AUTONOMOUS_DECISION: za snimke je korišten privremeni test superadmin i test lokali, svi obrisani po id-u; spisak lokala filtriran pretragom i tuđe kartice uklonjene iz prikaza prije snimanja.

## Notes for the next worker
- Sve stranice su na `theme-brand`; nove stranice ne trebaju omotač. Panel klase: `components/panel/ui.ts` (PAGE, BTN*, FIELD, LINK_BTN, TEXT_LINK); javne: `components/brand/public-shell.tsx`.
- U testovima koji renderuju `AdminLayoutContent` mock `next/navigation` mora imati `usePathname`.
- Poslije prijave ruter drži prethodnu stranicu skrivenu (Activity): u skriptama za snimke uraditi novo učitavanje ili filtrirati vidljive elemente.
- Pogrešna prijava iz skripte za snimke ostavlja red ograničenja prijave za izmišljeno ime (ističe samo).
- Caffe Bar Demo i tri korisnikova naloga nisu dirani.
