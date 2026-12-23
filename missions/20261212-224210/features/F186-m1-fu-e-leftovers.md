# F186: Ostaci F112 FU-E (follow-up F112 PARTIAL)

**Milestone:** M9
**Estimated worker time:** 30 minutes
**Depends on:** F112
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F112 clarification)

## Assertion IDs covered
- AS-036, AS-168

## Scope (iz handoffs/F112-handoff.md "Not done")
- Playwright `webServer` u CI na `next build` + `next start` (produkcijski režim) umjesto dev servera, ako je izvodljivo bez nestabilnosti; lokalno smije ostati dev.
- `setLocale` greška: toast korisniku + Sentry izvještaj (bez ličnih podataka), sa testom.
- Testovi u `AS-020`/`AS-165` koji provjeravaju izvorni kod regexom: preimenovati/označiti kao statičke provjere ili zamijeniti testovima ponašanja.
- `getLocale` mock u `AS-165-app` test: ukloniti krhkost.
- Flaky live: `AS-174-AS-175-order-note-live` (insert vraća null) — provjeriti `error` i koristiti retry helper kao u F124 FU-6.

## Definition of done
- Stavke urađene, puni suite + CI zeleni, bez zaostalih test podataka.
