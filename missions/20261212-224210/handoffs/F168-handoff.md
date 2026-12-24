# Handoff: F168 — Sitne M6 popravke, 2. prolaz (M6 scr. FU-B..FU-E)

## Status
COMPLETE

## Assertions covered
AS-122: PASS — nova pretplata vraća stanje na "connecting"; SIGNED_OUT / istekla sesija (TOKEN_REFRESHED bez sesije) daju "disconnected"; ponovni SIGNED_IN vraća stanje kanala; "connecting" duže od 20 s (CONNECTING_TIMEOUT_MS) prikazuje upozorenje o prekidu veze
AS-127: PASS — jačina 0 je poseban status data-sound="silent" (sa upozorenjem), ne "on"
AS-128: PASS — activate() koji vrati false prijavljuje se u Sentry (captureMessage, warning); true se ne prijavljuje
AS-133: PASS — poziv koji stigne dok su porudžbine u grešci svira svoju vrstu tačno jednom (zatečeni ne sviraju); neuspjelo učitavanje poziva se vidi na tabu porudžbina (requests-error + ponovi); lista poziva unutar OrderBoard-a pokazuje naziv stola i vrstu
AS-165: PASS — retryNet više ne ponavlja upis koji je mogao stići do servera; recoveredUsers() obrisan; greške čišćenja u teardown-u se loguju; AS-136 waitFor koristi toHaveBeenCalledTimes
AS-190: PASS — provjera "bez iznosa" pokriva i cijele iznose uz valutu ("350 KM", "350KM", "EUR 350", "€350"), ne i broj stola ("Sto 7"); unit + e2e koriste isti AMOUNT_RE

## Files changed
src/components/staff/staff-orders-provider.tsx
src/components/staff/service-request-card.tsx
src/components/staff/sound-control.tsx
src/components/staff/active-orders.tsx
src/components/staff/staff-nav.tsx
src/components/staff/time-ago.tsx
messages/sr.json
messages/en.json
tests/helpers/retry.ts
tests/helpers/live-fixtures.ts
tests/helpers/live-global-setup.ts
tests/helpers/amount-regex.ts
tests/unit/AS-122-AS-127-AS-128-AS-133-F168-hardening.test.tsx
tests/unit/retry-helper.test.ts
tests/unit/AS-165-live-fixtures-helper.test.ts
tests/unit/AS-135-AS-136-tables-overview.test.tsx
tests/unit/AS-190-payment-request-no-total.test.tsx
tests/unit/AS-124-time-ago.test.tsx
tests/unit/AS-128-F167-sound-hardening.test.tsx
tests/unit/AS-131-AS-132-order-advance.test.tsx
tests/unit/AS-138-AS-139-owner-orders.test.tsx
tests/unit/AS-140-staff-nav.test.tsx
tests/e2e/AS-190-guest-payment-no-total.spec.ts
tests/e2e/AS-140-staff-shell.spec.ts

## Commands run
`npx tsc --noEmit` (0)
`npm run lint` (0)
`npm test` (0; 256 fajlova, 1903 testova; grane 92.81%, linije 96.51%). Prvo puštanje je imalo 2 pada (AS-128-F167 očekivao data-sound "on" pri jačini 0; AS-132 fallback test nije javljao stanje kanala pa je "spaja se" > 20 s dalo upozorenje) — testovi usklađeni sa novim ponašanjem, ponovno puštanje zeleno.
Supabase MCP nije korišten (nema izmjene šeme ni žive baze; nema novih migracija).
CI verify i e2e: vidi "Notes for the next worker" (CI rezultat na SHA).

## Decisions made
- FU-B: zahtjevi se prate neovisno o `load.kind` (uklonjen uslov); prvo opažanje i dalje samo pamti zatečene pa nema lažnog zvuka. Lista poziva na tabu porudžbina prikazuje `requests-error` sa dugmetom „Pokušaj ponovo“ (reload(true)) kad je zadnje učitavanje poziva palo, i kada lista ima ranije podatke.
- FU-C: stanje veze se postavlja na "connecting" na početku efekta pretplate; `hasSession` i `channelState` su lokalni u efektu; "connecting" duže od CONNECTING_TIMEOUT_MS (20 s) se izlaže kao "disconnected" (upozorenje), a kad stigne SUBSCRIBED upozorenje nestaje.
- FU-D: `recoveredUsers()` obrisan umjesto korišten u teardown-u jer teardown radi u drugom procesu od radnika (lista u memoriji bi bila prazna); čišćenje test korisnika već ide po e-mail pravilima + sufiksu. `retryNet` ne mijenja potpis: fetch sloj (live-fixtures) označava mrežnu grešku nebezbjednog zahtjeva (POST/PATCH/DELETE na /rest, rpc) oznakom `[write-not-retried]` osim kad je zahtjev sigurno propao prije slanja (ECONNREFUSED, EAI_AGAIN, ENOTFOUND, UND_ERR_CONNECT_TIMEOUT), a retryNet takvu grešku ne ponavlja. Time su pokrivena sva ~40 poziva bez dirnanja svakog. Teardown loguje greške brisanja (console.error), ne obara pokretanje.
- FU-E: status "silent" ima svoj tekst (`StaffSound.silent`); AMOUNT_RE u tests/helpers/amount-regex.ts.
- Dopuna orkestratora: osvježavanje „prije N minuta“ na 15 s (TIME_AGO_INTERVAL_MS) + test da oznaka kasni za granicom minute najviše 15 s; „Prihvatio: ime“ sada i u panelu osoblja (`<OrderBoard showWho />` uvijek) + test; navigacija osoblja se prelama (flex-wrap umjesto overflow-x-auto) pa „Moj nalog“ nije odsječen, test u unit AS-140 i provjera granice u e2e AS-140 (telefon 375 px). Test AS-140 „scrolls horizontally“ je preimenovan i zamijenjen provjerom prelamanja (isti cilj: bez odsijecanja i bez vodoravnog prelijevanja stranice).
- AS-155 „server_error_and_network_failure“: već stabilizovan u F172 (`settled()` čeka kraj tranzicije prije novog klika; uzrok: toast se poziva unutar tranzicije dok je dugme još onemogućeno). Provjereno: 3 uzastopna puštanja zelena, ništa novo nije mijenjano.
- FU-5 (odluka o broju obrisane porudžbine i imenu osoblja) nije dio ovog zadatka (ostaje odluka).

## Out-of-scope work needed
- FU-5: odluka da li se dnevni broj obrisane porudžbine ponovo koristi; vlasnik ne može preimenovati osoblje zbog `profiles_guard`, brisanje osoblja može biti u sukobu sa `orders_status_flow` — riješiti prije M7 F064 (nije radnički zadatak).
- Pixel-7 e2e za navigaciju osoblja: playwright.config.ts pixel-7 projekat pokreće samo GUEST_SPECS; provjera „Moj nalog“ je dodana u desktop-chromium AS-140 spec na 375 px viewportu (nije pixel-7 projekat).

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: "connecting" granica 20 s (spec je tražio "N sekundi" bez broja).
AUTONOMOUS_DECISION: nav se prelama umjesto skraćenog natpisa (nema gubitka teksta; oba dopuštena u spec-u).
AUTONOMOUS_DECISION: recoveredUsers() obrisan (spec dopušta „use or delete“).

## Notes for the next worker
- Fajlovi u repou su CRLF; Edit alat može tražiti tačno poklapanje, bezbjednije je skriptom normalizovati prelome.
- CI (verify + e2e, uključujući AS-140 provjeru "Moj nalog" na 375 px) na SHA ff08cafe75e710c21aacf9fcfd5fe63b87a96cb0: success.
