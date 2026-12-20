# Handoff: F059 — Pregled stolova i automatsko oslobađanje

## Status
COMPLETE

## Assertions covered
AS-135: PASS — unit (logika: zauzet/slobodan, sortiranje po broju, veza preko table_id a ne naziva, obrisan sto ne ruši, neaktivan sto samo sa aktivnošću; komponenta: tekstualne oznake, prazno, greška, rezervno osvježavanje spiska) + e2e (/osoblje/stolovi uživo)
AS-136: PASS — unit (poslužena/odbijena + riješen poziv → slobodan, uživo preko Realtime događaja; novi zahtjev ponovo zauzima) + e2e (posluženo + riješen poziv → sto se sam oslobađa)
AS-132: PASS — reload ispravka: neuspjeh čitanja zahtjeva ne zaustavlja osvježavanje porudžbina (test)
AS-133: PASS — reload ispravka: neuspjeh čitanja porudžbina ne zaustavlja osvježavanje zahtjeva; neuspjeh bilo koje liste i dalje broji za „Veza prekinuta“ (testovi u oba smjera + oporavak)

## Files changed
src/components/staff/staff-orders-provider.tsx
src/lib/staff/orders.ts
src/lib/staff/orders-query.ts
src/lib/staff/requests.ts
src/lib/staff/requests-query.ts
src/lib/staff/tables.ts
src/lib/staff/tables-query.ts
src/components/staff/tables-grid.tsx
src/components/staff/staff-tables.tsx
src/app/osoblje/stolovi/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-135-AS-136-tables-overview.test.tsx
tests/e2e/AS-135-AS-136-tables-overview.spec.ts
tests/unit/AS-122-AS-123-staff-orders.test.tsx, AS-123-staff-orders-query.test.ts, AS-125-AS-128-new-order-sound.test.tsx, AS-129-AS-130-order-accept-reject.test.tsx, AS-131-AS-132-order-advance.test.tsx, AS-133-AS-134-staff-service-requests.test.tsx (samo dodato table_id u pomoćne objekte)
missions/20261212-224210/handoffs/evidence/F059-tables-busy.png, F059-tables-free.png

## Commands run
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npx playwright test tests/e2e/AS-135-AS-136-tables-overview.spec.ts --project=desktop-chromium` (0, 1 passed)
`npm test` (0) — 154 fajlova, 1132 testova, grane 90,58%
Supabase MCP: nije korišćen (bez promjene baze; RLS tables_select već dozvoljava osoblju čitanje stolova svog lokala).

## Decisions made
- Reload: Promise.allSettled umjesto Promise.all; svaka lista se spaja nezavisno, load=ready čim uspije čitanje porudžbina; svaki neuspjeh povećava brojač za oznaku „Veza prekinuta“, brojač se resetuje tek kad su obje liste uspjele.
- table_id dodat u upit i tip (StaffOrder/StaffRequest); veza za sto isključivo preko njega.
- Spisak stolova stiže sa servera (StaffTables, requireRole + PageGuard) i osvježava se klijentski svakih 30 s i pri povratku taba; neuspjeh osvježavanja zadržava stari spisak. Nema druge Realtime pretplate.
- Neaktivan sto bez aktivnosti se ne prikazuje; sa aktivnošću se prikazuje uz oznaku „Neaktivan sto“.
- Oznaka je tekst (Slobodan / N porudžbina / vrsta poziva) uz boju.

## Out-of-scope work needed
- Ručno oslobađanje stola je F060 (nije rađeno).
- Porudžbine/pozivi čiji je sto obrisan se ne prikazuju u pregledu stolova (i dalje su vidljive u listi Aktivne).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: rezervno osvježavanje spiska stolova je 30 s (isti FALLBACK_POLL_MS kao lista porudžbina).

## Notes for the next worker
- Manuelni scenario (lokalni server): 1) prijava kao osoblje, otvori Stolovi; 2) gost pošalje porudžbinu/poziv → sto postaje „porudžbina/poziv“; 3) posluži porudžbinu i riješi poziv → sto „Slobodan“. Izvršeno kroz e2e na lokalnom serveru; screenshotovi u handoffs/evidence.
- Side-effect: e2e čisti svoje podatke; nijedna druga tabela/stranica nije mijenjana.
