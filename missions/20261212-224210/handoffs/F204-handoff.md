# Handoff: F204 — Zaglavljen status ne smije blokirati gosta (FU-C)

## Status
COMPLETE

## Assertions covered
AS-111: PASS — e2e `test_AS_111_guest_unanswered_status_poll_blocks_neither_polling_nor_calls_and_orders` (desktop-chromium i pixel-7): jedan upit statusa nikad ne dobije odgovor, poziv konobaru ode, upiti se nastavljaju, status se mijenja, nova porudžbina ode. Na starom kodu isti test pada (poziv konobaru ne ode za 8 s). CI zelen na c259883, produkcija služi c259883.

## Files changed
src/app/m/[token]/orders/route.ts (novo)
src/app/m/[token]/actions.ts
src/lib/guest/device-orders-client.ts (novo)
src/lib/guest/device.ts
src/components/guest/my-orders.tsx
tests/e2e/AS-111-guest-hung-status-poll.spec.ts (novo)
tests/unit/AS-111-F204-poll-cancel.test.tsx (novo)
tests/unit/AS-111-AS-112-my-orders-live.test.tsx
tests/unit/AS-111-F155-stale-status-hint.test.tsx
tests/unit/AS-111-F200-poll-timeout.test.tsx
tests/unit/AS-113-AS-114-F200-guest-actions.test.ts
tests/unit/AS-110-AS-113-my-orders-ui.test.tsx
tests/unit/AS-106-AS-107-AS-110-AS-120-order-retry-and-tabs.test.tsx
tests/unit/AS-174-AS-175-order-note-form.test.tsx
missions/20261212-224210/handoffs/F204-handoff.md

## Commands run
`npm test` podijeljeno: 213 offline fajlova (`--fileParallelism --maxWorkers=3`) i 69 živih (serijski), pa `--merge-reports --coverage` (0) — 281 fajl prošao, 1 preskočen; 2066 testova prošlo, 2 preskočena; pokrivenost 95,53 / 92,93 / 94,05 / 96,52 %
`npm run lint` (0), `npm run typecheck` (0)
`npm run build` (0) — `ƒ /m/[token]/orders`
`npx playwright test AS-111 --workers=1 --project=desktop-chromium --project=pixel-7` (3 prošla, 1 pao: Next dev značka prekrila dugme korpe na pixel-7); poslije ispravke testa `AS-111-guest-hung` 2/2 (0)
isti e2e na starom kodu (git stash `actions.ts` i `my-orders.tsx`), desktop-chromium (1) — pao kako se očekuje
`git push origin main` (0); GitHub REST API na c259883: CI success, Deploy smoke success, Perf (LCP) success; `/api/version` = c259883
`curl` GET `/m/<nepostojeći token>/orders` na produkciji
MCP `execute_sql`: provjera stanja i brisanje jednog mog test lokala

## Decisions made
- GET ruta `/m/[token]/orders`; token uređaja ide u zaglavlju `x-device-token`, ne u adresi (logovi, Sentry). Odgovor je isti oblik kao kod stare akcije, `no-store`. Provjera tokena stola i uređaja je ista (zod + RPC `get_device_orders`).
- `getDeviceOrdersAction` je uklonjen, da ne ostane drugi put.
- Upit se prekida poslije 10 s (`MY_ORDERS_TIMEOUT_MS`) i kad se lista zatvori.
- Test F200 `slow_answer_still_applies_when_nothing_newer_arrived` je zamijenjen: prekinut upit po FU-C više ne može zakasniti s odgovorom. Novi test provjerava da se primjenjuje odgovor koji stigne unutar roka. Posljedica: veza kojoj treba više od 10 s za ovaj mali odgovor vidi napomenu o zastarjelom statusu (ili grešku s „pokušaj ponovo“ pri prvom učitavanju).
- U ostalim testovima promijenjeno je samo šta se zamjenjuje (novi klijentski modul umjesto akcije); tvrdnje su iste.
- Izgled nije mijenjan.
- Bez migracija; RPC nije mijenjan.

## Out-of-scope work needed
- `submitOrderAction` i `createServiceRequestAction` su i dalje Server Actions: ako jedna od njih zauvijek visi, druga čeka iza nje (status se sada osvježava). Ako treba i to, prebaciti slanje na POST rute s rokom.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: prekinut upit se ne čeka dalje (vidi Decisions made).
AUTONOMOUS_DECISION: pixel-7 e2e sakriva Next-ovu dev značku (`nextjs-portal`); u CI-u (produkcijski build) je nema.

## Notes for the next worker
- Prvi pixel-7 pokušaj je istekao na 240 s i ostavio moj test lokal `test-e2e-f204 ...`; obrisao sam samo njega (po id-u i imenu). Na kraju: samo Caffe Bar Demo, 3 naloga, 3 profila, 0 fajlova, 0 poruka, 0 porudžbina i zahtjeva van demo lokala. Demo lokal nisam dirao.
- Test status-a u jsdom-u zamijenjuj preko `@/lib/guest/device-orders-client` ili globalnog `fetch`.
- E2E AS-111-AS-112 prepisuje F048 screenshot-ove u `handoffs/evidence/`; vratio sam ih.
- AS-185 i AS-062 nisu pali.
