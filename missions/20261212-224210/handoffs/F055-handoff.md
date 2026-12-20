# Handoff: F055 — Podešavanje zvuka i jačine

## Status
COMPLETE

## Assertions covered
AS-126: PASS — unit (isključi/uključi, ostaje isključen poslije osvježavanja, jasna oznaka) + e2e (mute preživi reload)
AS-127: PASS — unit (jačina preko jednog GainNode, probni zvuk tek poslije puštanja klizača, pamti se u localStorage, pokvarena vrijednost/blokirano skladište ne ruši panel) + e2e (40% ostaje poslije reload-a)

## Files changed
src/lib/sound/settings.ts
src/lib/sound/engine.ts
src/components/staff/staff-orders-provider.tsx
src/components/staff/sound-control.tsx
messages/sr.json
messages/en.json
tests/unit/AS-126-AS-127-sound-settings.test.tsx
tests/unit/AS-125-AS-128-new-order-sound.test.tsx
tests/e2e/AS-126-AS-127-sound-settings.spec.ts
missions/20261212-224210/handoffs/evidence/F055-sound-muted.png
missions/20261212-224210/handoffs/F055-handoff.md

## Commands run
`npm test` (0 poslije ispravki; prvi pokret: 2 pada — AS-169 lint zbog set-state-in-effect i AS-128 test koji je kodirao staro ponašanje; oba ispravljena, ponovo prošli. Prije toga 1018/1020 prošlo)
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test AS-126 AS-125 --project=desktop-chromium` (0, 2 passed)
Supabase MCP nije korišten (nema izmjena baze).

## Decisions made
- Podešavanje (muted, volume) u localStorage ključ `staff-sound-settings`, po uređaju; čiste funkcije u src/lib/sound/settings.ts (parse/clamp/safe load/save).
- Engine: jedan GainNode za jačinu (za F097), setMuted/setVolume/preview; isActive = running I zvuk učitan; activate() vraća isto. Neuspjelo učitavanje -> „nije aktivan“ + dugme za ponovni pokušaj.
- Tri stanja u SoundControl: data-sound = on / muted / off (browser blokira). Klizač mijenja jačinu odmah, probni zvuk na onPointerUp/onKeyUp.
- Stanje settings u StaffOrdersProvider, učitava se u effectu (bez hydration razlike), uz eslint-disable za set-state-in-effect.
- Stari test AS-128 (activate vraća true bez učitanog zvuka) promijenjen na false po dopuni orkestratora.
- Nema server akcija/baze: spec traži pamćenje na uređaju.

## Out-of-scope work needed
F097: zvuk poziva konobara treba koristiti isti engine (isti GainNode) i poštovati muted.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Podrazumijevana jačina je 100% (puna), korak klizača 5%.

## Notes for the next worker
Manuelni scenario: 1) /osoblje, klikni „Uključi zvuk“, pomjeri klizač i pusti (čuje se probni ton); 2) „Isključi zvuk“, osvježi stranicu — piše „Zvuk je isključen“; 3) „Uključi zvuk“ — jačina je ista kao prije. Screenshot: missions/20261212-224210/handoffs/evidence/F055-sound-muted.png. CI rezultat je u poruci povratka.
