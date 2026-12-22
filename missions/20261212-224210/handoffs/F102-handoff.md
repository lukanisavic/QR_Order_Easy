# Handoff: F102 — PDF: 4 kartice po A4 i logo lokala

## Status
COMPLETE

## Assertions covered
AS-184: PASS — layout 2x2, 4 kartice po stranici, broj stranica za 1/4/5/8/9/50 stolova, QR modul >2pt
AS-185: PASS — logo nacrtan na svakoj kartici (brojanje image Do operatora po stranici), bez logoa/neispravan logo -> kartice se i dalje štampaju

## Files changed
src/lib/qr/logo.ts (novo)
src/components/panel/qr-pdf-export.tsx
tests/unit/AS-184-185-qr-pdf-logo.test.ts (novo)
missions/20261212-224210/handoffs/F102-handoff.md

## Commands run
`npx vitest run tests/unit/AS-184 tests/unit/AS-090` (0)
`npx vitest run --coverage` (0) — branches 92.22%, lines 96.08%
`npx tsc --noEmit` (0)
`npx eslint` on changed paths (0)

## Decisions made
- 4 kartice/A4 i ugrađivanje loga već postojali iz F037/F135; dopunjeno samo ono što je falilo: testovi i sigurno učitavanje loga.
- Logo se dohvata samo ako URL pripada javnom Storage-u istog Supabase projekta (host + /storage/v1/object/public/), provjera magic bajtova, limit 5 MB; ostalo -> null (kartice se štampaju bez loga).
- WebP (dozvoljen u F065) pdf-lib ne ugrađuje; konvertuje se u PNG preko canvas u browseru, uz fallback bez loga.
- Supabase MCP nije korišten (nema izmjene šeme); nema live testova ni test podataka u bazi/storage-u.

## Out-of-scope work needed
Nema. (Stvarna WebP->PNG konverzija u pravom browseru nije pokrivena jsdom testom; konvertor je injektovan u testu.)

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: URL logoa se validira prema NEXT_PUBLIC_SUPABASE_URL umjesto fiksnog imena bucket-a, jer ime bucket-a nije dio ugovora.

## Notes for the next worker
Manual (3 koraka): 1) Panel > QR kodovi, postaviti logo u podešavanjima. 2) Preuzeti PDF. 3) Provjeriti 4 kartice po strani, logo na vrhu svake, QR se skenira.
Test podaci u živoj bazi: nijedan kreiran.
