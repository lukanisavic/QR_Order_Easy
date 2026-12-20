# Handoff: F094 — Opšta napomena za cijelu porudžbinu

## Status
COMPLETE

## Assertions covered
AS-174: PASS — živi test submit_order (200 prolazi, 201 odbijen bez upisa, emoji/kvačice po tački koda, samo razmaci = bez napomene), forma (odsijeca na 200, brojač, ostaje pri grešci, briše se poslije uspjeha), e2e na oba projekta
AS-175: PASS — živi upit osoblja vraća opštu i napomenu stavke odvojeno; e2e: osoblje uživo vidi obje, svaku na svom mjestu; bez napomene nema praznog polja; HTML kao običan tekst; duga riječ ne širi karticu

## Files changed
src/components/guest/cart/guest-menu-cart.tsx
src/components/staff/order-board.tsx
src/components/staff/history-list.tsx
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/unit/AS-174-AS-175-order-note-form.test.tsx
tests/unit/AS-174-AS-175-order-note-live.test.ts
tests/e2e/AS-174-AS-175-guest-order-note.spec.ts
missions/20261212-224210/handoffs/evidence/F094-order-note-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F094-order-note-pixel-7.png

## Commands run
`npx tsc --noEmit` (0), `npx eslint .` (0)
`npx playwright test tests/e2e/AS-174-AS-175-guest-order-note.spec.ts --project=desktop-chromium --project=pixel-7` (0, 2 passed)
`npm test` (0 u 4. pokretanju: 1244 testova, grane 91,24%); prva tri pokretanja pala na nepovezanim živim testovima zbog mrežnih grešaka (ECONNRESET / fetch failed / timeout: AS-086, AS-057, AS-029-rls); svaki prolazi sam
Supabase MCP execute_sql (provjera ostataka u bazi)

## Decisions made
- Baza/RPC/migracija nisu mijenjani: submit_order (p_note, note_too_long, CHECK 200) već ispravno broji tačke koda; nije nađena rupa.
- Rupa u formi: HTML maxLength broji UTF-16 jedinice pa je emoji brojao 2 (limit 100 emoji umjesto 200). Uklonjen maxLength na opštoj napomeni; onChange sada koristi normalizeNote (tačke koda); dodat brojač order-note-counter; napomena učitana iz localStorage se takođe skraćuje.
- Kartice osoblja (aktivne i istorija): min-w-0, whitespace-pre-line i overflow-wrap:anywhere za napomene da duga riječ ne širi karticu na 375 px; tekst se prikazuje kao tekst (React escape).
- Novi e2e dodat u REQUIRED_SPECS (skripta i njen unit test).
- Ručni scenario: 1) gost doda proizvod, u korpi upiše napomenu stavke i opštu napomenu; 2) pošalje; 3) u panelu osoblja kartica odmah pokaže opštu napomenu ispod stavki, a napomenu stavke uz stavku.

## Out-of-scope work needed
- Napomena na stavci i dalje koristi HTML maxLength i brojač po .length (UTF-16), pa emoji broji 2 u polju stavke; sitna ista ispravka (normalizeNote u onChange, brojač po tačkama koda). Postojeći unit test AS-105 provjerava atribut maxlength, pa bi ga trebalo prilagoditi.
- submit_order koristi btrim (samo razmaci): napomena samo od tab/novog reda direktnim RPC pozivom bi se upisala; aplikacija je trimuje u JS pa se ne dešava kroz UI.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: stavka-napomena (maxLength) ostavljena netaknuta jer je van dopune orkestratora i test AS-105 provjerava atribut.

## Notes for the next worker
- Živa baza: u tabelama ostalo 6 test lokala i 3 profila od ranije (test-e2e-f154 x4 16:29/16:32 UTC, test-f031 x2 18:04 UTC) — nastali prije ovog rada, nisu moji; moji testovi sami čiste. Novih ostataka od mene: 0.
- Pune pokretanje je trajalo ~11 min i na nestabilnoj mreži živi testovi povremeno padaju.
