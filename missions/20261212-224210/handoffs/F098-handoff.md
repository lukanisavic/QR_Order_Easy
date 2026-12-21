# Handoff: F098 — Ukupan iznos stola kod zahtjeva za plaćanje

## Status
COMPLETE

## Assertions covered
AS-180: PASS — unit (kartica), živi RPC testovi (8) i e2e (desktop + mobilni) prolaze; kartica pay_card/pay_cash pokazuje „Ukupno: 23,50 €“.

## Files changed
supabase/migrations/20261225100000_table_payment_total.sql
src/lib/staff/table-total.ts
src/lib/supabase/database.types.ts
src/components/staff/service-request-card.tsx
messages/sr.json
messages/en.json
tests/unit/AS-180-table-payment-total.test.tsx
tests/unit/AS-180-table-payment-total-live.test.ts
tests/e2e/AS-180-guest-payment-total.spec.ts
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
missions/20261212-224210/handoffs/F098-handoff.md

## Commands run
Supabase MCP apply_migration table_payment_total (ok) i execute_sql provjera test podataka (ok)
`npx tsc --noEmit` + `npx eslint src tests scripts --quiet` (0)
`npx vitest run` AS-180 unit + AS-133/134 (0); live AS-180 8/8 (0)
`npx playwright test AS-180-guest-payment-total.spec.ts --project=desktop-chromium --project=pixel-7` (0, 2 passed)
`npm test` (0): 169 fajlova, 1278 testova, branch 91.21%, statements 94.83% (prvi pokušaj: AS-120-submit-order-live hook timeout i AS-182 mrežni; ponovljeno samo ta dva fajla: prošli, pa cijeli paket zelen)

## Decisions made
- RPC `public.table_payment_total(p_table_id)` (security invoker, RLS, execute samo authenticated/service_role) vraća total_cents i unserved_count u jednom upitu; centi = round(price_snapshot*100)*quantity.
- Početak računa: doslovno „slobodan = nema aktivnih porudžbina ni otvorenih poziva“ bi poništio iznos čim se posljednja porudžbina posluži (prije zahtjeva za plaćanje), pa bi iznos uvijek bio 0. Zato je granica posljednje RJEŠAVANJE plaćanja (pay_card/pay_cash) u trenutku kad je sto bio slobodan (nijedna porudžbina aktivna ni drugi poziv otvoren). Poslužene poslije toga ulaze; odbijene ne; neposlužene se samo broje za napomenu „+ N porudžbina još nije poslužena“.
- Kartica čita iznos kroz browser klijent (RLS) i osvježava ga kad se promijeni potpis porudžbina tog stola u provajderu (poslužena napušta aktivne).
- Greška učitavanja pokazuje „Iznos se nije učitao.“ (nikad pogrešan iznos); učitavanje je skeleton.

## Out-of-scope work needed
- Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Ako sto još nikad nije imao riješeno plaćanje, računa se posljednjih 24 h (da se ne zbraja cijela istorija). Razlog: spec ne definiše početak bez prethodnog plaćanja.
AUTONOMOUS_DECISION: Granica „slobodan“ vezana za riješeno plaćanje (vidi Decisions), jer inače scenarij „dvije poslužene pa plaćanje → zbir obje“ nije moguć.

## Notes for the next worker
- Manual verification (3 koraka): 1) gost naruči i osoblje posluži porudžbinu; 2) gost klikne „Želim platiti“ → karta/gotovina; 3) na kartici zahtjeva osoblje vidi „Ukupno: X,XX €“ (i napomenu ako ima neposluženih).
- Screenshot: missions/20261212-224210/handoffs/evidence/F098-payment-total-{desktop-chromium,pixel-7}.png (generisano e2e testom).
- Nepoznati nepovezani testovi koji povremeno padaju: AS-120-submit-order-live (hook timeout), AS-182-table-delete-guard (mrežno); ponovni pokušaj prošao.
- Test podaci u živoj bazi nakon rada: 0 lokala, 0 profila, 0 auth korisnika kreiranih u zadnja 3 h.
