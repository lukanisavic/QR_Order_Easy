# F124: Sitna ojačanja M2 (FU-4) (M2 scrutiny 2. prolaz, FU-4)

**Milestone:** M9 — Završna provjera i objava
**Estimated worker time:** 30 minutes
**Depends on:** F112
**Follow-up of:** F016 (missions/20261212-224210/milestones/M2-scrutiny.md — drugi prolaz, FU-4)

## Assertion IDs covered
- AS-035
- AS-161
- AS-057

## Follow-up scope (from M2-scrutiny.md, 2. prolaz)
Implementirati preporuke FU-4 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati follow-up sekciju i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F016 (features/F016-*.md, sekcija „Clarified implementation“, i clarifications/F016-clarification.md).

## Definition of done
Naslijeđeno od F016, plus: svaka tvrdnja koja je u M2-scrutiny.md (2. prolaz) bila FAIL sada ima test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e koje dodaš/mijenjaš pokrenuto lokalno. GitHub Actions run na HEAD-u zelen za OBA joba (verify, e2e), provjereno preko API-ja.

## Dodatno — M2 scrutiny 4. prolaz (minor FU, orkestrator)
Preuzeti „Recommended follow-up“ iz `milestones/M2-scrutiny.md` (4. prolaz) u cjelosti: zaštita u `scripts/ci-rls-mutation.sh` prihvata SAMO host tačno `127.0.0.1` ili `localhost` (parsirati URL, ne tražiti tekst); jedinstvena oznaka za profiles provjeru; politike prije mutacija resetovati iz migracija; kreiranje test korisnika sigurno za ponavljanje; greške čišćenja glasno padaju; trial-lokal test proširiti na čitanje osoblja i sve probe upisa.

- (M2 UX / F022) Odbijeni vlasnik se vodi na `/na-cekanju` (URL kaže „pending“). Uvesti neutralnu rutu (npr. `/status-lokala`) ili posebnu `/odbijen`, ažurirati route-guard i AS-029/AS-045 testove; tekst ostaje „Zahtjev nije odobren“.

- ~~(F025) opoziv sesija~~ — premješteno u F130 (M3).

- (F131) `/nalog`, `/iskljucen` i `/na-cekanju` još ispisuju Date.now() upozorenje kad ih otvori prijavljen korisnik. Primijeniti isti `connection()` popravak i dodati te rute u prijavljene zahtjeve u `scripts/check-prerender-warnings.mjs`.

- (M3 UX) Svaka stranica, i javna /prijava, šalje cijeli paket prevoda sa admin tekstovima. Slati svakoj oblasti samo njene prevode (next-intl: ograničiti poruke po layoutu).
- (M3 UX) ~196 NEXT_REDIRECT „validate instant“ grešaka u dev logu pri preusmjeravanju pogrešne uloge — ukloniti po aktuelnoj Next.js preporuci.

- (M3 UX) Živa baza ima 10 zaostalih test lokala u statusu pending (nazivi „F008 test …“, „F010 test …“, „test-f15 …“, kreirani 2026-12-13 od ranijih testova). Obrisati ih (i njihove vlasnike u auth) preko admin klijenta, SAMO redove sa tim prefiksima, i popraviti testove F008/F010/F015 da uvijek čiste za sobom (cleanup u finally/afterAll).

- (F039) Superadmin editor menija (`/admin/lokali/[id]/meni`) nema upload slike kategorije ni galeriju. Dodati ih (superadmin već ima storage pravo), sa testom.
- (orkestrator, 2026-12-14) AS-092 unit test povremeno pada lokalno (prijavljeno u F142) — stabilizovati.
- (orkestrator, 2026-12-14, M4 scrutiny 3. prolaz FU-1, major) tests/unit/AS-092-qr-deactivate.test.tsx > test_AS_092_failure_action_error_and_network_show_toast: drugi klik pogađa još onemogućeno dugme (useTransition pending) — čekati da se dugme ponovo omogući; test mora deterministički dokazati generičku poruku greške na drugom mrežnom padu.
- (orkestrator, 2026-12-14, M4 UX) U fixture lokal tokom UX validacije upisani su strani redovi (sto „Sto 1“, proizvod „Coca Cola“) — istražiti izvor (paralelni e2e/seed protiv žive baze?) i osigurati da testovi ne pišu u tuđe fixture lokale.

- Napomena orkestratora (2026-12-17, F044): tests/unit AS-082-tables-ui pada lokalno samo u punom npm test runu, prolazi sam — ispitati zajedno sa AS-092.

- Napomena orkestratora (2026-12-17, iz F047): regenerisati src/**/database.types.ts (nedostaju RPC tipovi submit_order, get_device_orders); dev overlay 'uncached data' na /m/[token] može presresti klikove na malim ekranima u e2e.

- Napomena orkestratora (2026-12-17, iz F044–F092): lokalni puni npm test povremeno pada na live testovima pod opterećenjem (AS-024, AS-058, AS-068-storage-venue-live, AS-120-submit-order-live: hook timeout 30–60 s). CI zelen. Ispitati paralelizam/timeout live suite-a.
- (M5, 2026-12-20) Zaostalo u živoj bazi iz prekinutih testova (2026-12-13 do 2026-12-19): 15 lokala sa nazivom „test-…“ (najviše „test-e2e-f47 Lokal …“) i 6 korisnika „test-…@“. Nijedan nije od F154/F158. Uključiti u isto čišćenje; prije brisanja izlistati i obrisati samo tačno te zapise.

## Dopuna orkestratora (2026-12-20): ostaci prekinutih e2e pokretanja iz F060
Lokali (0 porudžbina, prefiks `test-e2e-f154`): 9b3a0300-fbbd-4bff-98fb-418724ead38d, 77695566-de7c-4a45-b497-7eca8e6d5717, b0fd5a76-8540-4083-b0c6-2ef971c7deab, 2f40e6c5-2ada-474f-941b-109e1fde1785. Korisnici: dd24c2f7-d575-4e24-aace-5c838b83e8e0, 72cc5655-26e7-42f1-aa57-a5888952251a. Obrisati zajedno sa ostalima, po id-u, uz provjeru prefiksa.
- Dodatno iz rada na F062 (prekinut postojeći test, 0 porudžbina, prefiks `test-f031`): lokali a97f1d32-e92a-4f4e-b194-89f7f994fc2d, 5750f10b-e82b-472b-97cb-d5ca42e7b51f; korisnik b3680119-b5f4-4a04-a519-ca5adb3fdc2a.
- Još (bez porudžbina i korisnika): 7b6b77e8-162b-475c-9216-22796d026b61 („F010 test…“, 2026-12-20 18:45 UTC), 8f746188-3ed2-48cf-8d23-9d3ace2dad88 („test-f148…“, 2026-12-21 02:19 UTC).

## Dopuna orkestratora (pregled F164)
- Pravilo za prepoznavanje test podataka je u `scripts/test-data-rules.mjs` — čišćenje koristi ISTO pravilo (izvještaj prvo, brisanje tek nakon provjere liste).
- AS-030 pravi korisnike na domenu `@staff.qr-order-easy.invalid`, koji pravilo ne pokriva: ili promijeniti test na dozvoljeni domen, ili dodati taj domen u pravilo (uz `test-` prefiks), pa i njihove ostatke uključiti u čišćenje.
- F164 izvještaj: 43 stara test lokala i 25 korisnika u živoj bazi (pregledati prije brisanja).
- Istorija migracija u živoj bazi (F169): postoje 3 unosa (`orders_count_received` = prazan `select 1`, `orders_count_received_impl`, `orders_count_received_prune_empty`) naspram jednog fajla `20261231100000_orders_count_received.sql` u repou. Uskladiti zapis istorije (bez ponovnog izvršavanja SQL-a) i dokumentovati.

## Dopuna (2026-12-22, nakon F171)
- Live istorija migracija za F171 ima 2 unosa (`venues_logo_url_check` https-only i `venues_logo_url_check_allow_http_local`) naspram jednog repo fajla `20261231110000_venues_logo_url_check.sql` (konačna verzija). Uskladiti bez ponovnog izvršavanja.

## Dopuna (2026-12-22, nakon F172)
- `registerOwner` ima isti obrazac rollback-a kao stari `createStaff`: ako upis profila padne, a `deleteUser` ne uspije, ostaje auth korisnik bez profila. Primijeniti F172 pristup (retry deleteUser, Sentry, `orphan_auth_user_id`-slično čišćenje pri sljedećem pokušaju) + test.
- 4 starija test auth korisnika (F012, F015, F031, 13.–20. dec) i dalje su u live bazi — dio postojećeg spiska za čišćenje.

## Dopuna (2026-12-22, nakon M7 UX)
- Live baza ima 22 lokala u statusu `pending`, svi su test ostaci (13.–21. dec): imena `F008 test <suffix>`, `F009 test <suffix>`, `F010 test <suffix>`, `test-f13 a <suffix>`, `test-f15 <suffix>`. Većina nema vlasnika. Imena `F00N test ...` NE počinju sa `test`, pa ih `scripts/test-data-rules.mjs` vjerovatno ne hvata — proširiti pravilo (tačan obrazac `^F0\d\d test [a-z0-9]+$`) i izvor testova promijeniti da koristi `test-` prefiks. Brisati tek nakon popisa tačnih redova.

## Dopuna (2026-12-22, CI)
- CI e2e job je dva puta (F177, F077) visio do 30-min timeout-a u `playwright install --with-deps`. Keširati Playwright browsere (actions/cache po verziji @playwright/test) ili koristiti zvanični Playwright container image, i dodati timeout na sam korak instalacije.
- Povremeno nestabilni live testovi u punom suite-u (prolaze sami): AS-028 register-owner, AS-030 login, AS-034 roles, AS-032 throttle (F177 stabilizovao). Naći zajednički uzrok (paralelno opterećenje live baze / rate limit auth-a) — npr. ograničiti paralelizam live fajlova.

## Dopuna (2026-12-23, nakon F078)
- Ostaci iz prekinutog F078 run-a i ranijih: korisnici `test-f067-{su,ob,sa,oa}-mxztp3zld55r8@example.invalid` (23.12. 07:40); lokali `test-f148 mxwndc27`, `test-f031 a/b mxw5o8gy`, `test-e2e-f154 A/B` (sufiksi `mxw2d8t822x16`, `mxw29jj8mi416`) sa vlasnicima. Svi odgovaraju scripts/test-data-rules.mjs.

## Dopuna (M8 scrutiny FU-6)
**FU-6 (minor, out of M8 scope): AS-141 live fixture.** In tests/unit/AS-141-retention-live.test.ts `beforeAll`, check `error` on the `tables` inserts (and wrap them in the existing `retryNet`), so a transient failure is retried or reported with a cause instead of `Cannot read properties of null`. Track this with the other flaky live fixtures in F124.

## Dopuna (2026-12-23, nakon F184)
- CI verify je jednom (783ed0f) visio tačno 10 min na "Install Playwright system deps" i drugi pokušaj nije krenuo iako je step timeout 22 min. Pogledati log tog run-a (zahtijeva auth — `gh run view --log` ako se gh instalira, ili GitHub UI), provjeriti ponašanje nick-fields/retry pri timeout-u (npr. `retry_on: any`, `timeout_minutes` 5) i apt lock/mirror.

## Dopuna (2026-12-23, nakon F089)
- CI e2e (eaa1607) je pao na "Install Playwright system deps (cache hit)" za ~3 min — oba pokušaja nove skripte su pala brzo (ne visenje). Vjerovatno apt mirror/lock greška. Provjeriti log (traži auth); razmotriti `sudo apt-get update` prije `install-deps`, ili preskakanje install-deps kad su paketi već prisutni na runner image-u (ubuntu-latest već ima većinu), ili zvanični Playwright container za e2e.
