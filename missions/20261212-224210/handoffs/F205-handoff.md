# Handoff: F205 — Ponovna pretplata kad se realtime kanal zatvori (FU-D)

## Status
COMPLETE

## Assertions covered
AS-122: PASS — e2e `test_AS_122_order_appears_live_after_the_server_closes_the_channel` (u pravu vezu ubačen `phx_close`; panel se sam ponovo pretplati, porudžbina stiže za < 2 s bez osvježavanja) i postojeći `test_AS_122_AS_123_...` prolaze (desktop-chromium, 2/2). Na starom kodu novi e2e pada (stanje se nikad ne vrati na „connected“), a 7 od 10 novih unit testova pada (preostala 3 čuvaju ponašanje koje se ne smije promijeniti). CI zelen na b94644c, produkcija služi b94644c.

## Files changed
src/components/staff/staff-orders-provider.tsx
src/lib/realtime/orders-channel.ts
tests/unit/AS-122-F205-resubscribe.test.tsx (novo)
tests/e2e/AS-122-F205-realtime-resubscribe.spec.ts (novo)
tests/e2e/AS-122-AS-123-staff-orders-live.spec.ts
tests/unit/AS-122-AS-127-AS-128-AS-133-F168-hardening.test.tsx
missions/20261212-224210/handoffs/F205-handoff.md

## Commands run
`npm test` podijeljeno: 218 offline fajlova (`--fileParallelism --maxWorkers=3`) i 65 živih (serijski, u dva dijela), pa `--merge-reports --coverage` (0) — 282 fajla prošla, 1 preskočen; 2076 testova prošlo, 2 preskočena; pokrivenost 95,52 / 92,89 / 94,07 / 96,55 %
`npm run lint` (0; 2 upozorenja iz starog generisanog `.vitest/cov-live`), `npm run typecheck` (0)
`npx playwright test AS-122 --workers=1 --project=desktop-chromium` (0) — 2 prošla
isti novi e2e i unit fajl na starom kodu (oba izvorna fajla privremeno iz HEAD) (1) — padaju kako se očekuje
`git push origin main` (0); GitHub REST API na b94644c: CI success, Deploy smoke success; `/api/version` = b94644c
MCP `search_docs` (postgres_changes `wait`), `execute_sql` (provjera čistoće baze)

## Decisions made
- `CLOSED` dok je panel otvoren: kanal se uklanja i pravi novi, s razmakom 1, 2, 4 ... 30 s. Razmak se vraća na 1 s tek ako je veza prije toga radila bar 30 s, da kanal koji odmah puca ne vrti petlju.
- Trajna greška (`CHANNEL_ERROR` / `TIMED_OUT`): biblioteka sama pokušava ponovo; ako se kanal ne spoji za 30 s (`RESUBSCRIBE_AFTER_ERROR_MS`), zamjenjuje se novim.
- Prijava poslije odjave (ili isteka sesije): nova pretplata i odmah učitavanje liste. Obični `SIGNED_IN` / `TOKEN_REFRESHED` bez prethodne odjave ne dira kanal.
- Svaka pretplata ima svoju temu (`staff-orders-<venue>-<n>`): `client.channel` za istu temu vraća postojeći kanal, a uklanjanje je asinhrono. Sve što javi stari kanal zanemaruje se.
- Uključena opcija `postgres_changes_options.wait` (realtime-js 2.120.0): „connected“ tek kad server potvrdi pretplatu na bazu. Zato je iz postojećeg e2e-a uklonjena pauza od 750 ms (test je stroži).
- U F168 testu `sign_out_..._sign_in_restores_channel_state` promijenjeno je očekivanje: poslije prijave „connected“ tek kad novi kanal to javi (ranije odmah, na osnovu starog kanala). To je ponašanje koje FU-D mijenja.
- Izgled nije mijenjan; bez migracija.

## Out-of-scope work needed
- Ako kanal ostane spojen, a server javi `system` grešku za postgres_changes (npr. prekid replikacije), pretplata se ne obnavlja; pokriva ga rezervno učitavanje na 30 s.
- Prijavljivanje zatvorenog/neispravnog kanala u Sentry nije dodato (F206 se bavi prijavljivanjem grešaka).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: „persistent error“ = kanal koji se 30 s poslije greške nije sam spojio.
AUTONOMOUS_DECISION: uključen `wait` (spec kaže „consider“); provjeren e2e testom protiv žive baze i u CI-u.

## Notes for the next worker
- `npx vitest run <mnogo fajlova>` na Windowsu puca sa „command line is too long“; koristiti `node node_modules/vitest/vitest.mjs run ...`.
- Zatvaranje kanala u e2e-u: `page.routeWebSocket`, zapamtiti `join_ref` i temu iz `phx_join`, pa stranici poslati `[join_ref, join_ref, topic, "phx_close", {}]`.
- E2E AS-122-AS-123 prepisuje `handoffs/evidence/F052-staff-orders.png`; vratio sam je.
- Na kraju u bazi: samo Caffe Bar Demo, 3 naloga, 3 profila, 0 fajlova, 0 poruka. Demo lokal nisam dirao.
