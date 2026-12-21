# Handoff: F167 — Sitne M6 popravke (M6 scrutiny FU-4)

## Status
COMPLETE

## Assertions covered
AS-128: PASS — activate() kvar ide u Sentry (test_AS_128_activate_failure_is_reported_to_sentry_and_does_not_throw); dugme se i dalje vraća na „nije aktivan“ (stari testovi)
AS-129: PASS — dvije različite zaposlene sesije istovremeno prihvataju istu porudžbinu: tačno jedan ok, accepted_by = pobjednik (6 krugova, živa baza)
AS-138: PASS — vlasnik stvarno poziva setProductUnavailableAction i resolveRequestAction (prava sesija + prava baza), i protiv tuđeg lokala (not_found / nije riješeno)
AS-139: PASS — ime pobjednika se upisuje (accepted_by_name / served_by_name) i u paralelnom testu; stari testovi zeleni
AS-165: PASS — live-fixtures: ponavljanje samo GET/HEAD (+ prijava i stvaranje korisnika), bez lažnog 200, sužen regex, ukupni rok 40 s < 60 s, REQUIRE_LIVE=1; pokrivenost grana 91.43% (prag 90)
AS-174: PASS — dužina napomene poslije btrim u submit_order (živo) i u noteSchema (trim + NUL/usamljeni surogati)
AS-190: PASS — regex `\d+[.,]\d{2}` u svim jediničnim slučajevima (gotovina, konobar, bez stola, dva zahtjeva) + e2e varijanta za gotovinu (REQUIRED_SPECS za AS-190 podignut na 2)

## Files changed
supabase/migrations/20261227100000_products_guard_allow_list.sql
supabase/migrations/20261227110000_submit_order_note_length_after_trim.sql
src/components/staff/staff-orders-provider.tsx
src/components/staff/staff-shell.tsx
src/components/staff/tables-grid.tsx
src/components/staff/sound-control.tsx
src/lib/sound/engine.ts
src/lib/guest/order.ts
messages/sr.json
messages/en.json
tests/helpers/live-fixtures.ts
tests/helpers/live-env.ts
tests/helpers/retry.ts
tests/setup.ts
.github/workflows/ci.yml
scripts/check-e2e-projects.mjs
tests/unit/AS-122-F167-realtime-state.test.tsx
tests/unit/AS-128-F167-sound-hardening.test.tsx
tests/unit/AS-129-F167-parallel-advance-live.test.ts
tests/unit/AS-138-F167-owner-actions-live.test.ts
tests/unit/AS-174-F167-note-schema.test.ts
tests/unit/AS-174-F167-note-trim-live.test.ts
tests/unit/AS-165-live-fixtures-helper.test.ts
tests/unit/AS-190-payment-request-no-total.test.tsx
tests/unit/AS-135-AS-136-tables-overview.test.tsx
tests/unit/AS-131-AS-132-order-advance.test.tsx
tests/unit/AS-133-AS-134-staff-service-requests.test.tsx
tests/unit/AS-138-AS-139-owner-orders.test.tsx
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/e2e/AS-190-guest-payment-no-total.spec.ts
tests/e2e/AS-122-AS-123-staff-orders-live.spec.ts
tests/e2e/AS-125-AS-128-staff-sound.spec.ts
tests/e2e/AS-131-AS-132-order-advance.spec.ts
tests/e2e/AS-133-AS-134-staff-service-requests.spec.ts
tests/e2e/AS-135-AS-136-tables-overview.spec.ts
tests/e2e/AS-174-AS-175-guest-order-note.spec.ts
tests/e2e/AS-177-AS-178-guest-daily-number.spec.ts

## Commands run
`npm test` (vitest run --coverage) (0) — 178 fajlova, 1319 testova, grane 91.43%
`npx tsc --noEmit` (0)
`npx eslint .` (0)
MCP supabase apply_migration products_guard_allow_list (ok), submit_order_note_length_after_trim (ok)
MCP supabase execute_sql: provjera definicija funkcija i grantova poslije primjene; provjera da je drop_table_payment_total primijenjen na živoj bazi (0 funkcija table_payment_total); proba allow-liste na privremenoj tabeli sa „budućom“ kolonom (transakcija vraćena): zaposleni je blokiran (42501) na future_col, prolazi na is_unavailable
MCP supabase execute_sql: nema zaostalih F167 test lokala/korisnika (0/0)

## Decisions made
- (a) „conn“ ne počinje kao „disconnected“ doslovno (to bi pri svakom učitavanju bljesnulo upozorenje „Veza prekinuta“); uveden je `realtime` sa tri stanja „connecting“ / „connected“ / „disconnected“. „connecting“ nikad ne tvrdi da je veza dobra i ne prikazuje upozorenje; bez sesije stanje je „disconnected“ (upozorenje) i kasniji SUBSCRIBED ga ne briše. `data-realtime` je na nevidljivom `RealtimeMarker` (`data-testid="realtime-state"`) u StaffShell-u; e2e čeka `[data-realtime="connected"]` + 750 ms poravnanja za postgres_changes (SUBSCRIBED stiže malo prije sistemske poruke da su promjene baze aktivne), umjesto 3 s pauze (8 spec fajlova).
- Dopuna orkestratora (tables-grid): „pozivi nisu učitani“ više nije odmah trajna greška. Provider ima `requestsFailed`; ako početno učitavanje poziva nije uspjelo, odmah se pokušava ponovo (jednom pri mount-u). Dok to traje prikazuje se „učitavanje“, tek poslije neuspjeha greška sa posebnim tekstom `StaffTables.requestsError` („Pozivi osoblju se nisu učitali, pa stanje stolova nije pouzdano.“) i dugmetom „Pokušaj ponovo“. Pločice „slobodan“ se ne prikazuju ni u jednom od tih stanja.
- (b) Jačina 0: prikazuje se upozorenje (`sound-volume-zero`) umjesto da se tretira kao isključeno (stanje „uključeno“ ostaje, ali s jasnim upozorenjem). Probni zvuk samo poslije Arrow/Page/Home/End tipki.
- (c) activate() catch šalje u Sentry.
- (d) live-fixtures: ponavljanje samo GET/HEAD, plus dva izuzetka koja su bezbjedna: POST /auth/v1/token (prijava) i POST /auth/v1/admin/users (stvaranje korisnika, jer je oporavak ionako potreban). Svi upisi (rest, rpc) imaju tačno jedan pokušaj. Lažni 200 je zamijenjen jasnim oporavkom: korisnik se čita sa servera, odgovor nosi zaglavlje `x-live-fixtures-recovered: existing-user`, a e-mail je u `recoveredUsers()` (globalTeardown ga ionako briše po test-* pravilima). Zadano 4 pokušaja × 10 s, ukupni rok `RETRY_BUDGET_MS = 40 s` < testTimeout/hookTimeout 60 s (test čita vitest.config.mts). Regex mrežnih grešaka suzen (bez golog „network“ i bez svakog UND_ERR). `retryNet` (setup-level) ostaje, samo sa užim regexom.
- (d) REQUIRE_LIVE=1: `tests/helpers/live-env.ts` + `tests/setup.ts` (uz postojeći CI_REAL_DB); lokalno uz REQUIRE_LIVE učitava .env; `ci.yml` postavlja REQUIRE_LIVE=1.
- (h) products_guard: allow-lista preko `to_jsonb(new) - 'is_unavailable' is distinct from to_jsonb(old) - 'is_unavailable'` za svakoga ko nije superadmin ni vlasnik (ne samo za ulogu 'staff'); buduće kolone su zaključane automatski. Primijenjeno na živu bazu preko MCP-a i provjereno.
- (i) submit_order: provjera dužine (opšte i stavke) poslije btrim; nova migracija (stare nisu mijenjane). noteSchema: `transform(stripUnstorable)` pa refine nad trim-ovanom dužinom; vrijednost se NE trimuje u šemi (trim radi toOrderItems/baza). NUL u bazi je ionako nemoguć u text/jsonb pa se uklanja na klijentu.
- (e) i (f), (g) kako je traženo. AS-190 REQUIRED_SPECS = 2 (kartica + gotovina) i u jediničnom testu skripte.
- Testovi koji su pretpostavljali „bez sesije“ ( getSession → null ) a provjeravaju upozorenje veze dobili su sesiju u mocku (AS-135/136, AS-131/132).

## Out-of-scope work needed
- AS-133 minor iz M6 izvještaja („ServiceRequestList vraća null kad učitavanje porudžbina padne“) nije u FU-4; nije rađeno (test test_AS_133_requests_still_listed_when_orders_failed_to_load već postoji i prolazi za provider, ali komponenta service-request-card.tsx:76 nije provjerena u ovoj funkciji).
- FU-5 (ponovna upotreba dnevnog broja, preimenovanje osoblja / brisanje osoblja) — odluka, ne kod.
- e2e testovi nisu pokretani lokalno (zahtijevaju Playwright + ključeve); CI e2e job ih izvršava.

## Blockers
(nema)

## Autonomous decisions
AUTONOMOUS_DECISION: „connecting“ umjesto doslovnog početnog „disconnected“ (vidi Decisions made), da se izbjegne lažno upozorenje pri svakom učitavanju a da se ukloni lažno „connected“.
AUTONOMOUS_DECISION: pored GET/HEAD ponavljaju se i prijava i stvaranje korisnika (bezbjedni/oporavljivi), jer orkestratorska napomena traži oporavak postojećeg korisnika poslije mrežne greške.
AUTONOMOUS_DECISION: pri jačini 0 prikazano je upozorenje (ne tretira se kao isključeno), jedna od dvije dopuštene opcije iz FU-4 (b).

## Notes for the next worker
- Živa baza: dvije nove migracije su primijenjene preko MCP-a (verzije 20261221142842 i 20261221142902 u evidenciji baze, imena products_guard_allow_list i submit_order_note_length_after_trim); fajlovi u repou su 20261227100000/20261227110000 (isti sadržaj). CI ih primjenjuje na lokalnom steku iz fajlova.
- Živi test podaci: svi F167 testovi sami brišu (afterAll + globalTeardown); upit poslije rada: 0 F167 lokala, 0 F167 korisnika. U bazi je od ranije 22 „test*“ lokala i 9 test-*@example.invalid korisnika (nisu moji, nisu brisani).
- Nijedan nepovezan živi test nije bio nestabilan u punom prolazu.
