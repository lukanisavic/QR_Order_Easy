# F163: Pouzdano lokalno puštanje svih testova (iz pregleda F094/F096)

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 45 minutes
**Depends on:** F098

## Assertion IDs covered
- AS-165: (pokrivenost i pouzdanost automatskih testova)

## Problem
Pun `npm test` lokalno često ne prođe iz prvog puta zbog testova koji nemaju veze sa izmjenom (prolaze kad se puste sami), pa svaki radnik pušta sve 3–4 puta. Viđeno: F094 (AS-086, AS-057, AS-029: fetch failed / ECONNRESET / timeout), F096 (AS-030, AS-079: „user already registered“; AS-109, AS-113, AS-174: hook timeout; jedan radnik nije startovao). `vitest.config` već ima `fileParallelism: false` i 30 s.
Dodatno: prekinuta pokretanja ostavljaju test lokale u živoj bazi (popis u F124).

## Draft scope
- Naći uzrok svake vrste pada (ne samo dići timeout): npr. fiksni e-mailovi/korisnička imena koji se sudaraju sa ostacima ranijih pokretanja → jedinstveni po pokretanju; ponovni pokušaj samo za mrežne greške pri pravljenju/brisanju test podataka (ne za provjere); previše istovremenih konekcija; testovi koji ne čekaju svoje čišćenje.
- Čišćenje u afterAll i kad test padne; zajednički pomoćnik za pravljenje i brisanje test lokala/korisnika sa jednim prefiksom.
- Opciono: skripta koja prijavi (ne briše) zaostale test lokale/korisnike starije od 1 h.
- Dokaz: pun `npm test` 3 puta zaredom bez ijednog pada, sa vremenom trajanja, u handoff-u. Pokrivenost ostaje ≥ 90%.
- Ne mijenjati šta testovi provjeravaju; ne isključivati testove.

## Clarified implementation (naslijeđeno, F090)
Vidi clarifications/F090-clarification.md. Kod engleski, tekstovi srpski; logika u src/lib i tests/helpers; bez ličnih podataka u logovima.

## Definition of done
- 3 uzastopna puna `npm test` bez pada, CI zelen (verify i e2e).
- Nijedan novi zaostali test red u živoj bazi poslije pokretanja.
