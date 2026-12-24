# F193: Kontakt forma na atomskom throttle-u + e2e čišćenje throttle redova (F126 FU)

**Milestone:** M9
**Estimated worker time:** 30 minutes
**Depends on:** F192
**Tag:** [CLARIFIED-AUTO] (follow-up F126 Out-of-scope; nasljeđuje F126 → F123 i roditeljske clarification-e)

## Assertion IDs covered
- AS-013, AS-015, AS-032

## Scope (iz handoffs/F126-handoff.md, Out-of-scope)
1. `src/lib/landing/contact.ts`: zamijeniti odvojeno blocked-pa-record sa jednim atomskim pozivom (`hitThrottle` / `auth_throttle_hit` ili ekvivalentna funkcija za kontakt scope) — bez trke pri paralelnim slanjima. Ponašanje prema korisniku nepromijenjeno (ista poruka/limit).
2. Ažurirati AS-013 / AS-015 mockove; dodati test (ID asercije u imenu) da paralelna slanja preko limita ne prolaze.
3. e2e registracija/prijava: posle testa obrisati throttle redove koje su testovi napravili (test-e2e-* ključevi) ili koristiti izolovan ključ; nema zaostalih redova u `private.auth_attempts` posle suite-a.

## Definition of done
- Puni suite + lint + typecheck zeleni, CI zelen na SHA, živa baza čista (samo Caffe Bar Demo + 3 naloga, prazan auth_attempts od testova), nijedna stvarna e-pošta poslata.
