# Handoff: F218 — Panel osoblja: novi izgled

## Status
COMPLETE

Kod ca17b5c je na main i na produkciji (`/api/version` = ca17b5c). CI (verify + e2e), Perf (LCP) i Deploy smoke: success.

## Assertions covered
AS-207: PASS — osoblje: svijetla tema (i dijalozi i obavijesti), tamnoplava bočna traka od md, navigacija na dnu telefona, narandžasta aktivna stavka i broj porudžbina (unit F218, snimci). Vlasnik i superadmin prelaze u F219/F220.
AS-192: PASS — dio za osoblje: tačno jedan SVG logo na tamnoplavom u okviru panela, i na /nalog.
AS-122: PASS — nova porudžbina ulazi u „Na čekanju“, broj u navigaciji raste (unit F218; e2e AS-122 i AS-122-F205 lokalno i u CI).
AS-123: PASS — sto, stavke, količine, napomene, ukupno (unit F218, e2e AS-122-AS-123).
AS-124: PASS — „prije N minuta“ na karticama porudžbina i zahtjeva (unit AS-124, F218).
AS-125: PASS — zvuk na novu porudžbinu (unit F218, e2e AS-125-AS-128).
AS-126: PASS — isključi/uključi, pamti se (unit F218, e2e AS-126-AS-127).
AS-127: PASS — klizač jačine, pamti se (unit F218, e2e AS-126-AS-127).
AS-128: PASS — neaktivan zvuk je narandžasta traka sa dugmetom (unit F218, e2e, snimci).
AS-129: PASS — „Prihvati“ premješta karticu u „U pripremi“ sa imenom (unit F218, e2e AS-129-AS-130).
AS-190: PASS — narandžaste kartice plaćanja nemaju iznos (unit F218, e2e AS-190).

## Files changed
src/components/staff/{body-theme,icons,staff-frame}.tsx, ui.ts (novo)
src/lib/staff/identity.ts (novo)
src/components/staff/{staff-nav,staff-shell,order-board,order-actions,service-request-card,sound-control,tables-grid,history-list,products-list,time-ago}.tsx
src/components/panel/language-switch.tsx
src/app/globals.css
src/app/osoblje/{layout,page}.tsx, osoblje/{istorija,proizvodi,stolovi}/page.tsx
src/app/panel/porudzbine/page.tsx, panel/porudzbine/{istorija,proizvodi,stolovi}/page.tsx (samo razmaci)
src/app/nalog/{content,password-form}.tsx
messages/sr.json, messages/en.json (StaffNav.accountShort, StaffNav.activeCount)
tests/unit/AS-207-AS-122-AS-129-F218-staff-look.test.tsx (novo)
tests/unit/AS-034-area-pages.test.tsx, tests/unit/AS-161-change-password-ui.test.tsx
missions/20261212-224210/handoffs/evidence/F218-*.png

## Commands run
`npm test` podijeljeno (vitest): offline (`--fileParallelism --maxWorkers=3`, živi izuzeti sa `--exclude=`) 241 fajl / 1950 testova (0); 60 živih serijski 59 prošlo, 1 preskočen, 347 testova (0); `--merge-reports --coverage` (0): 300 fajlova prošlo, 1 preskočen, 2297 testova prošlo, 2 preskočena; pokrivenost 95,95 / 93,15 / 95,1 / 96,96 %
`npm run lint` (0; 4 upozorenja iz generisanih `.vitest` izvještaja), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test AS-12 AS-13 AS-140 AS-161 AS-162 AS-079 AS-190 --workers=1 --project=desktop-chromium` na `next start -p 3218` (0): 22/22. Stari dokazni snimci koje e2e prepiše vraćeni.
Privremena skripta sa snimcima (375/768/1280, plus 320 i 1024; puno, prazno, prekid veze, zvuk isključen/nula, dijalog, obavijest, tastatura, EN, vlasnik), lokalno i na produkciji (0): na stranicama osoblja nema mete ispod 44 px, vodoravnog skrola ni grešaka u konzoli
`git push origin main` (0): ca17b5c; GitHub javni API: CI (verify, e2e), Perf (LCP), Deploy smoke za ca17b5c — success
MCP `execute_sql` (samo čitanje): 3 lokala (Caffe Bar Demo + dva ranija ostatka), 3 naloga, 3 profila, 2 porudžbine, 6 zahtjeva, 0 fajlova

## Decisions made
- Tema: klasa `.theme-brand` na omotaču i, dok je ekran prikazan, na `body` (`BodyTheme`, useLayoutEffect). Tako je dobijaju dijalozi i Toaster, a `dark:` varijante se isključuju. Efekat se uklanja i kad ruter sakrije stranicu (provjereno odjavom: body je opet samo `theme-dark`). `Toaster` nije mijenjan (boje idu preko `--popover`), test `AS_020_toaster_is_forced_dark` ostaje.
- Kolone se prikazuju kad sadržaj ima bar 700 px (1024+ px ekran); inače jedna lista istim redom (na čekanju, u pripremi, spremno), sa naslovima grupa. „Prihvaćeno“ stoji u „U pripremi“ sa vidljivom oznakom; ostali statusi su u naslovu kolone (na kartici samo za čitač ekrana).
- Kartica na čekanju ima narandžasti obrub (dizajn: sivi), da se nova porudžbina ne previdi.
- Kontrola zvuka zadržava sva stanja, poruke, dugmad i klizač (dizajn ima samo jedno dugme). Neaktivan i isključen zvuk su upadljiva traka; aktivan je mirna traka, od 1280 px uz naslov.
- Jezik je pod logom (bočna traka) odnosno u zaglavlju telefona; „Odjavi se“ ostaje na dnu ekrana Aktivne; na telefonu je „Moj nalog“ ispisan „Nalog“ (pristupačno ime ostaje „Moj nalog“).
- Ime i lokal u podnožju bočne trake: novi upit nad vlastitim profilom (RLS); greška ide u Sentry i podnožje se izostavi.
- /nalog dobija okvir osoblja samo za ulogu staff; vlasnik i superadmin vide ga kao prije (polja i dugme su sada 44 px za sve).
- Dugi nazivi proizvoda se prelamaju (ranije odsječeni).
- Izmijenjeni postojeći testovi: `AS-034` (naslov stranice osoblja je sada „Aktivne porudžbine“, kao na odobrenom ekranu; mock prevoda čita pravi namespace) i `AS-161-change-password-ui` (mock za `usePathname`, `useRouter` i Supabase, jer /nalog za osoblje sada ima navigaciju). Provjere ponašanja nisu slabljene. `AS-020` nije mijenjan.

## Out-of-scope work needed
- Panel vlasnika: stavke bočnog menija su 36 px, dugme „Meni“ 28 px (F219).
- Prva boja stranice pri hladnom učitavanju /nalog je još tamna dok se ne utvrdi uloga (fallback `null`); F220 kad svi paneli budu svijetli (može se tada staviti svijetlo na body u root layoutu).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: broj na „Aktivne“ broji porudžbine (kao na ekranu), ne i zahtjeve; prikazan je i na telefonu.
AUTONOMOUS_DECISION: tabovi vlasnika na telefonu su bez ikonica da stanu u jedan red.
AUTONOMOUS_DECISION: dijalog odbijanja ima X od 44 px i kod vlasnika (ranije 28 px).

## Notes for the next worker
Za F219 (i F220) ponovo iskoristiti:
- `BodyTheme` (`components/staff/body-theme.tsx`): staviti u okvir panela; time su pokriveni portali, fokus prsten, zatamnjenje i X dijaloga i obavijesti iznad donje trake (pravila `body.theme-brand` u globals.css).
- `StaffFrame` je obrazac ljuske: jedan `<aside>` (`contents` na telefonu, bočna traka od md) sa `PanelLanguageSwitch variant="staff"` (tamnoplavo zaglavlje, klasa `.on-navy` za dugmad na tamnom), navigacijom i podnožjem sa identitetom; gradijent na omotaču drži traku tamnoplavom cijelom visinom; donji razmak 92 px za traku na telefonu.
- `StaffNav` (grana za `/osoblje`): klase `ITEM`, `ITEM_ACTIVE`, `ITEM_IDLE`, `PILL` za traku na dnu / bočnu navigaciju i značku s brojem. Ikonice: `components/staff/icons.tsx`.
- Zajedničke klase: `components/staff/ui.ts` (PAGE, PAGE_TITLE, CARD, BTN_PRIMARY, BTN_OUTLINE, EMPTY, ERROR_BOX, NOTE). Samo tokeni teme; test `AS_207_static_check...` to čuva za `components/staff`.
- `fetchStaffIdentity` (`lib/staff/identity.ts`) radi i za vlasnika.
- Kad vlasnik pređe na svijetlo, zajedničke komponente ne treba dirati; promijeniti samo tabove u `StaffNav` po dizajnu i okvir u `app/panel/layout-content.tsx`.
- Dva ranija test lokala (0d5c1324…, b3d52780…) i dalje čekaju potvrdu korisnika; nisu dirani. Caffe Bar Demo nije diran.
