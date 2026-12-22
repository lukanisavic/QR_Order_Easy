# Handoff: F169 — Broj porudžbina za danas/sedmicu/mjesec broji primljene porudžbine (M7 scr. FU-1)

## Status
COMPLETE

## Assertions covered
AS-149: PASS — counts today/week/month = primljene porudžbine po danu created_at (Europe/Podgorica), bez odbijenih; 2 otvorene => today===2; 23:50 primljena / 00:10 posluženo broji se na dan prijema; guardi `if (x.ok)` uklonjeni.
AS-154: PASS — loadHomeSummary.today === 2 za 2 pending; kartica vremena posluženja označena "(danas)" (sr/en).

## Files changed
supabase/migrations/20261231100000_orders_count_received.sql
messages/sr.json
messages/en.json
tests/unit/AS-149-AS-154-orders-received-live.test.ts
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-live.test.ts
tests/unit/AS-154-owner-home-summary-live.test.ts
tests/unit/AS-142-AS-153-daily-stats-live.test.ts
tests/unit/AS-051-admin-venue-stats-live.test.ts
missions/20261212-224210/handoffs/F169-handoff.md

## Commands run
`npm test` (0) — 212 files, 1513 tests, branches 92.34%
`npx tsc --noEmit` (0)
`npx eslint .` (0)
MCP supabase apply_migration (orders_count_received [placeholder, see notes], orders_count_received_impl, orders_count_received_prune_empty), execute_sql (revert proof, restore, leftover check)
Revert proof: bump_orders_received set to no-op live -> all 4 new live tests FAILED; restored -> pass.

## Decisions made
- orders_count = primljene (created_at dan, Europe/Podgorica), bez odbijenih (AS-152). Upis pri prijemu u daily_venue_stats pa preživljava brisanje posle 7 dana (F068).
- Idempotentnost: okidač poredi stanje prije/poslije ("broji se" = status<>'rejected', dan = created_at). Odbijanje umanjuje isti dan jednom; ponovljeni UPDATE ne mijenja broj. Promjena created_at (samo testovi) premješta broj. Prazan red (sve nule) se briše pri umanjenju.
- record_order_stats više ne dira orders_count; served/rejected/serve_seconds/proizvodi ostaju po danu posluženja/odbijanja.
- Backfill: za stare dane čije porudžbine više ne postoje orders_count = served_count (procjena po danu posluženja, odbijene izuzete); za porudžbine koje još postoje (nije rejected) broj se skida sa dana posluženja i upisuje na dan prijema; otvorene se dodaju na dan prijema.
- Kartica na početnoj: "Prosječno vrijeme posluženja (danas)".
- Postojeći testovi (AS-142/149/051) prilagođeni novoj semantici (odbijene se ne broje: mjesec 3, sedmica 12.10. = 1).

## Out-of-scope work needed
- Nema.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: backfill starih (obrisanih) dana koristi served_count kao procjenu jer tačan dan prijema više nije poznat.

## Notes for the next worker
- Greškom je prvo primijenjena prazna migracija "orders_count_received" (select 1) na živu bazu; stvarni SQL je primijenjen kao orders_count_received_impl i orders_count_received_prune_empty. Fajl u repou je jedan, konačan; live verzije se i inače razlikuju od imena fajlova (migrations/README).
- Živa baza: nema zaostalih test lokala/korisnika iz ovog rada (22 starijih "test%" lokala i 9 test korisnika od ranije nisu moji).
