# Handoff: F160 — Tačna oznaka plaćanja i kraj odbrojavanja

## Status
COMPLETE

## Assertions covered
AS-115: PASS — oznaka plaćanja tačna; zastarjela vrsta se briše na cooldown
AS-172: PASS — potvrda nestaje na kraju odbrojavanja; sat unazad ne zaključava duže od 60 s
AS-173: PASS — oba dugmeta za plaćanje se otključavaju poslije minuta; kraj iz budućnosti svodi se na 60 s

## Files changed
src/components/guest/service-buttons.tsx
src/lib/guest/service.ts
tests/unit/AS-114-AS-115-service-buttons.test.tsx

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 135 files, 926 tests passed, coverage thresholds met
New 5 tests verified failing on old code (git stash of src) before the fix.

## Decisions made
- cooldownRemaining clamps to 60 s; stored ends are capped on load and rewritten by the 1 s tick when the clock jumps back.
- Zapamćena vrsta se briše na cooldown samo ako lokalno nije bilo aktivnog limita (ref na ends); inače bi test "card and cash at once" (kartica ok, keš cooldown) izgubio oznaku „Poslato“ za karticu.
- Potvrda se uklanja efektom kad preostalo vrijeme padne na 0.
- No DB changes; no MCP used.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: payKind cleared only when no local pay cooldown was active at response time (see Decisions).

## Notes for the next worker
CI result recorded below by orchestrator check.
