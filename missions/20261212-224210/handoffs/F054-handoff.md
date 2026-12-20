# Handoff: F054 — Zvučni signal za novu porudžbinu

## Status
COMPLETE

## Assertions covered
AS-125: PASS — unit (pravila: zatečene ne zvuče, jedan signal za više odjednom, nikad dvaput, ne za promjenu statusa, nalaz poslije prekida veze zvuči) + e2e sa 3 konteksta: signal stiže < 2 s dok je zaposleni na tabu „Stolovi“, drugi lokal ne zvuči
AS-128: PASS — unit i e2e: oznaka „Zvuk nije aktivan“ + dugme „Uključi zvuk“ prije klika, poslije osvježavanja i kad se AudioContext uspava; klik pušta probni zvuk

## Files changed
src/lib/sound/new-order-alert.ts
src/lib/sound/engine.ts
public/zvuk/nova-porudzbina.wav
src/components/staff/staff-orders-provider.tsx
src/components/staff/sound-control.tsx
src/components/staff/order-board.tsx
src/components/staff/active-orders.tsx
src/components/staff/staff-nav.tsx
src/components/staff/time-ago.tsx
src/app/osoblje/layout-content.tsx
messages/sr.json
messages/en.json
tests/unit/AS-125-AS-128-new-order-sound.test.tsx
tests/unit/AS-122-AS-123-staff-orders.test.tsx
tests/unit/AS-162-panel-language.test.tsx
tests/e2e/AS-125-AS-128-staff-sound.spec.ts
missions/20261212-224210/handoffs/evidence/F054-sound-off.png
missions/20261212-224210/handoffs/F054-handoff.md

## Commands run
`npm test` (0 — 145 fajlova, 1000+ testova; AS-162 popravljen mockom nakon prvog pada, ponovo 10/10)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test AS-122 AS-140 AS-125 --project=desktop-chromium` (0, 3 passed)
Supabase MCP nije korišten (nema izmjena baze).

## Decisions made
- Stanje i jedina Realtime pretplata prebačeni u StaffOrdersProvider u layoutu osoblja; OrderBoard je samo prikaz. Layout učitava početnu listu sa servera. Time zvuk i pretplata rade na svim tabovima.
- StaffNav tabovi su sada next/link (nema punog učitavanja, AudioContext preživi); e2e provjerava da se navigation entries ne mijenja.
- Zvuk: Web Audio, generisan WAV (dva tona, ~0.7 s, bez licence) u public/zvuk/. Engine (src/lib/sound/engine.ts) je odvojen od pravila (new-order-alert.ts) da se F055 (isključivanje/jačina) i F097 (poziv konobara, drugi zvuk) lako dodaju.
- „Aktivan“ = AudioContext.state === running; statechange događaj odmah vraća oznaku kad telefon uspava zvuk.
- Tracker pamti viđene id-eve; prvo uspješno učitavanje samo pamti (i poslije početne greške).
- useNow vraća null do prvog crtanja u browseru (popravlja hydration upozorenje iz F053); TimeAgo bez vremena prikazuje prazan <time>.

## Out-of-scope work needed
F055: isključivanje i jačina zvuka. F097: zvuk poziva konobara (dodati drugi zvuk u engine.play(name)).

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Zvuk se pušta samo za status pending; porudžbina koja se prvi put vidi u drugom statusu ne zvuči.

## Notes for the next worker
Manuelni scenario: 1) prijavi se kao zaposleni, klikni „Uključi zvuk“ (čuje se probni ton); 2) pređi na tab „Stolovi“; 3) sa telefona pošalji porudžbinu preko QR stola — čuje se signal za < 2 s. Screenshot (zvuk nije aktivan poslije osvježavanja): missions/20261212-224210/handoffs/evidence/F054-sound-off.png. CI rezultat je u poruci povratka.
