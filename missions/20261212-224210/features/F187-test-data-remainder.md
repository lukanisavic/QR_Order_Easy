# F187: Preostali test podaci + test nazivi sa test- prefiksom (F124 FU 3+4)

**Milestone:** M9
**Estimated worker time:** 30 minutes
**Depends on:** F124
**Tag:** [CLARIFIED-AUTO] (follow-up F124 PARTIAL; nasljeđuje F124 i roditeljske clarification-e)

## Assertion IDs covered
- AS-161, AS-165

## Scope (iz handoffs/F124-handoff.md, Out-of-scope)
3. Test sources still name venues "F008 test ..." (F008/F009/F010 tests): change names to `test-f0NN ...` and add finally/afterAll cleanup.
4. AS-030 staff domain: rule already covers `test.`/`test-` @staff domain; check AS-030 test emails use that prefix.

## Dopuna orkestratora (AUTONOMNA ODLUKA, korisnik odobrio brisanje test podataka)
Nakon F124 u live bazi ostaju očigledni test ostaci koje pravila ne hvataju:
- 4 lokala `F011 A <suffix>` / `F011 B <suffix>` (14.12.).
- ~14 auth korisnika `@example.invalid` sa lokalnim dijelom `f0NN-...` / `f1NN-...` (13.–20.12.), dio bez profila.
`@example.invalid` je rezervisana domena (RFC 2606) i nikad nije stvarna adresa. Proširiti scripts/test-data-rules.mjs: korisnik je test ako je email `^f\d{3}-[a-z0-9.-]+@example\.invalid$` (+ unit test); lokal je test ako ime odgovara `^F0\d\d [A-Z] [a-z0-9]+$` ILI mu je vlasnik test korisnik. EKSPLICITNO isključiti `demo.vlasnik@example.invalid`, `demo.konobar@...` i lokal "Caffe Bar Demo" (test koji to dokazuje). Pravi superadmin nalog se nikad ne dira. Prvo spisak (bez stvarnih adresa), pa brisanje preko `node scripts/cleanup-stale-test-data.mjs --delete`, pa ponovno brojanje. Cilj: u bazi ostaju samo Caffe Bar Demo + demo nalozi + superadmin.

## Definition of done
- Pravila prošireno i testirano, izvorni testovi koriste `test-` prefiks i čiste u finally/afterAll, 0 test ostataka, puni suite + CI zeleni.
