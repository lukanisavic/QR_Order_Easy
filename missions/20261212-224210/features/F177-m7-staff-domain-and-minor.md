# F177: Rezervisan domen osoblja + sitne M7 popravke (M7 scr.2 FU-8, FU-9)

**Milestone:** M7
**Estimated worker time:** 30 minutes
**Depends on:** F176
**Tag:** [CLARIFIED-AUTO] (M7 scrutiny pass 2, FU-8; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-144, AS-141, AS-146, AS-149, AS-154, AS-160, AS-185, AS-187, AS-188, AS-052

## Scope (iz milestones/M7-scrutiny.md, FU-8)
**FU-8: Reserve the staff email domain (AS-144).**
- Owner registration, and any other path that creates an auth user from a user-supplied email, must reject addresses ending in `@staff.qr-order-easy.invalid`, case-insensitively. Use `registerSchema.email` with a new error key.
- Add a unit test for the schema, and a live test that registering an owner with that domain fails while staff username creation for that name still succeeds.


## Odluka orkestratora (AUTONOMNA)
Broj porudžbina svuda (vlasnik AS-149/154 i superadmin AS-052) NE uključuje odbijene porudžbine — isto pravilo kao F169 odluka. Zapisati to u kod (komentar/konstanta) i test za AS-052.

## Definition of done
- Sve stavke iz Scope urađene, testovi sa ID-jevima tvrdnji, dokaz da novi testovi padaju bez popravke, live migracije = tačno jedan unos po repo fajlu, puni suite + CI zeleni, bez zaostalih test podataka.

## Scope dodatak (FU-9)
**FU-9: Minor M7 hardening bundle.** Optional; not needed for PASS.
- AS-141 test: also assert the job command calls `delete_old_orders()`, and use 7d+1h vs 6d23h ages.
- AS-160: extend the probe to return `cron.job.command` and assert an allow-list of job names.
- AS-154 live test: assert `today` for the owner's own venue.
- AS-149 e2e: replace `toContainText("1")` with an exact match.
- AS-146: return success with a warning, or retry, when revoke fails after the password changed. Document or shorten the access-token lifetime.
- AS-185: show an owner-facing notice when the logo cannot be embedded, and send the failure to Sentry.
- AS-188: make the empty-state text cover paid venues.
- AS-187: add an upper bound and a `min` on the date input.
- Record the decision that "orders" counts exclude rejected orders, for AS-052 and AS-149.


## Dopuna orkestratora (nakon F176)
- Top 10 (stats_product_totals) grupiše po `name_snapshot`: preimenovan proizvod se dijeli na dva reda, a dva različita proizvoda istog imena se spajaju. Ako `daily_product_stats` ima product id, grupisati po njemu i prikazati posljednje ime; ako nema, dokumentisati ograničenje u kodu i testu (bez nove šeme ako bi to zahtijevalo veliki rad).
- `tests/unit/AS-032-login-throttle.test.ts` je pao 3 puta u punom suite-u (prošao 7/7 sam). Naći uzrok (dijeljeno stanje / vrijeme / mreža) i stabilizovati bez povećanja timeout-a.
