# Handoff: F056 — Prihvatanje i odbijanje porudžbine

## Status
COMPLETE

## Assertions covered
AS-129: PASS — unit (akcija zove promjenu u accepted, zabranjeno bez sesije, loš id, već obrađeno, greška mreže) + UI (dvoklik šalje jednom, kartica se odmah ažurira) + živi test (accepted_by i accepted_by_name tačni, drugi lokal/porudžbina nepromijenjeni, display_name se ne može lažirati, prazno ime -> username) + e2e
AS-130: PASS — unit (prazan/razmaci/301 znak odbijeni bez poziva baze, razlog se trimuje) + UI (dugme onemogućeno dok je razlog prazan, razlog se ne gubi pri grešci mreže) + živi test (rpc odbija bez razloga, upisuje razlog) + e2e

## Files changed
src/lib/staff/order-actions.ts
src/app/osoblje/actions.ts
src/components/staff/order-actions.tsx
src/components/staff/order-board.tsx
src/components/staff/staff-orders-provider.tsx
messages/sr.json
messages/en.json
supabase/migrations/20261222100000_staff_display_name_guard.sql
tests/unit/AS-129-AS-130-order-accept-reject.test.tsx
tests/unit/AS-129-AS-130-accept-reject-live.test.ts
tests/e2e/AS-129-AS-130-accept-reject.spec.ts
tests/unit/AS-058-rls-isolation-gaps.test.ts
tests/unit/AS-122-AS-123-staff-orders.test.tsx
tests/unit/AS-125-AS-128-new-order-sound.test.tsx
tests/unit/AS-126-AS-127-sound-settings.test.tsx
missions/20261212-224210/handoffs/evidence/F056-reject-dialog.png
missions/20261212-224210/handoffs/F056-handoff.md

## Commands run
`npm test` (0 poslije ispravke; prvi pokret: 1 pad u AS-058 jer je stari test tražio da zaposleni smije mijenjati display_name; ažurirano po dopuni orkestratora; ostalih 1044 prošlo)
`npm run lint` (0)
`npx tsc --noEmit` (0)
`npx playwright test AS-129 --project=desktop-chromium` (0, 1 passed)
Supabase MCP: list_migrations, apply_migration (staff_display_name_guard) — primijenjeno i na živoj bazi
Živi test AS-129-AS-130-accept-reject-live (0, 7 passed)

## Decisions made
- Server Action (src/app/osoblje/actions.ts) provjerava ulogu (staff/owner, lokal aktivan), zove rpc set_order_status pod korisnikovom sesijom (RLS drži lokal), pa ponovo čita porudžbinu da kartica bude odmah tačna; logika je u src/lib/staff/order-actions.ts (čiste funkcije s injektiranim zavisnostima).
- Nema react-hook-form u projektu; forma je jednostavno React stanje, zod šema (rejectOrderSchema) dijeljena sa serverom.
- Provider dobio applyOrder (upsert iz odgovora bez čekanja Realtime-a).
- invalid_transition/not_found: poruka „već obradio neko drugi“ + tiha ponovna učitavanja liste; dijalog se zatvara.
- Migracija: profiles_guard sada štiti i display_name (superadmin i servisni ključ i dalje smiju); snimak imena preskače prazno/razmake i koristi username. Verzija u repou 20261222100000 (živa baza ima svoju vremensku oznaku).
- Stari test AS-058 (zaposleni smije mijenjati display_name) promijenjen u suprotno jer to nalaže dopuna orkestratora.

## Out-of-scope work needed
Nema. Zaposleni na /osoblje nemaju dugmad za preparing/ready/served (to je F057+ ako postoji u planu).

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Vlasnik (owner) takođe smije zvati akciju (RLS ga drži u svom lokalu), iako se panel osoblja otvara samo za staff.

## Notes for the next worker
Manuelni scenario: 1) kao zaposleni otvori /osoblje s porudžbinom na čekanju, klikni „Prihvati“ — status odmah postaje „Prihvaćeno“; 2) na drugoj porudžbini klikni „Odbij“ — dugme „Odbij porudžbinu“ je onemogućeno dok razlog nije unesen; 3) upiši razlog i potvrdi — kartica nestaje, gost vidi razlog. Screenshot: missions/20261212-224210/handoffs/evidence/F056-reject-dialog.png. CI rezultat je u poruci povratka.
