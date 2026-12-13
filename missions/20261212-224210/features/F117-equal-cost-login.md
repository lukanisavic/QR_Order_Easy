# F117: Jednak trošak neuspjele prijave (FU-5)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 15 minutes
**Depends on:** F113
**Follow-up of:** F015 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-5)

## Assertion IDs covered
- AS-032

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-5 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).


## Clarified implementation
Naslijeđeno od F015 (features/F015-*.md, sekcija „Clarified implementation“, i clarifications/F015-clarification.md).

## Definition of done
Naslijeđeno od F015, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).

## Dodatno — revizija ranijih handoff-ova (orkestrator)
- (F013/F015 handoff) Nema ograničenja broja pokušaja u aplikaciji. Provjeriti (web-pretraga) koje rate limite Supabase Auth već primjenjuje na hosted projektu; ako pokrivaju prijavu i registraciju, zapisati to u handoff i mapirati 429 na poruku „Previše pokušaja, pokušajte kasnije“. Inače dodati jednostavno ograničenje po identifikatoru.

## Dodatno — nestabilni živi testovi (orkestrator, nakon F116)
- `AS-062-schema.test.ts` (anon_cannot_read_profiles) jednom pao pod punim opterećenjem, sam prolazi. Ranije AS-057 „fetch failed“. Napraviti zajednički helper sa retry-jem za mrežne greške u setup-u živih suite-ova i primijeniti ga u svim živim testovima (samo na setup/seed, NE na same provjere).
