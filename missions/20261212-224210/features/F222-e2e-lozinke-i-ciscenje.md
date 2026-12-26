# F222: E2E nasumične lozinke i glasno čišćenje svuda (F208 FU)

**Milestone:** M9
**Estimated worker time:** 30 minutes
**Depends on:** F221
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F208)

## Assertion IDs covered
- AS-062, AS-161

## Scope
„Out-of-scope work needed“ iz `missions/20261212-224210/handoffs/F208-handoff.md`: preostale e2e specifikacije na `randomPassword` / `cleanupAccounts`; živi `beforeAll` koraci prijavljuju grešku baze umjesto „Cannot read properties of null“.

## Definition of done
- Nema fiksne lozinke za naloge na živoj bazi; neuspjelo čišćenje obara test; tvrdnje se ne slabe; pun npm test, lint, typecheck i CI zeleni; živa baza čista.

## Dodatak (F220)
Obrisati nekorišćene `components/ui/sheet.tsx` i `components/ui/dropdown-menu.tsx` ako pretraga potvrdi da ih niko ne koristi.
