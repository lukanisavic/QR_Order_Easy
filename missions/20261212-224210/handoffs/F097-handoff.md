# Handoff: F097 — Poseban zvuk za poziv konobara i plaćanje

## Status
COMPLETE

## Assertions covered
AS-179: PASS — testovi biraju bafer po vrsti (order vs waiter/pay_card/pay_cash), isti context i GainNode, mute/jačina, pad učitavanja drugog zvuka, anti-nagomilavanje, validan WAV.

## Files changed
src/lib/sound/engine.ts
public/zvuk/poziv-konobara.wav
tests/unit/AS-179-service-request-sound.test.ts
missions/20261212-224210/handoffs/F097-handoff.md

## Commands run
`npx tsc --noEmit` + `npx eslint` (0)
`npx vitest run --coverage` (0): 167 files, 1259 tests passed; branches 91.3%
Nije korišten Supabase MCP (nema izmjene šeme); žive baze: nije kreiran nijedan test lokal/korisnik (novi testovi su bez mreže).

## Decisions made
- Drugi zvuk (3 kratka pika 1320 Hz, 0,66 s, 29 KB, 22050 Hz mono 16-bit, generisan) kroz isti engine, isti AudioContext i GainNode; waiter/pay_card/pay_cash dijele ga.
- Učitavanje drugog zvuka je neobavezno: ako ne uspije, pozivi sviraju zvuk porudžbine, aktivnost ostaje tačna.
- Anti-nagomilavanje: isti bafer se ne pušta češće od 250 ms (samo play, ne preview); porudžbina i poziv u istom trenutku sviraju oba.
- Provider nije mijenjan (već zove play(kind)); zatečeni pozivi ne sviraju (postojeća logika, testovi AS-125 prolaze).

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: razmak 250 ms za anti-nagomilavanje (spec ne daje broj).

## Notes for the next worker
Manual (3 koraka): 1) otvoriti panel osoblja, kliknuti „Uključi zvuk“; 2) gost pošalje porudžbinu pa poziv konobara; 3) čuju se dva različita zvuka, isključen zvuk ušutkava oba.
Nema Playwright/screenshot jer UI nije mijenjan.
