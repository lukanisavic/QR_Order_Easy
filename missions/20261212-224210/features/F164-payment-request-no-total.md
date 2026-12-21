# F164: Zahtjev za plaćanje bez iznosa (odluka korisnika)

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F098

## Assertion IDs covered
- AS-190: Zahtjev za plaćanje (kartica ili gotovina) stiže u panel osoblja sa nazivom stola i načinom plaćanja, bez ikakvog iznosa računa.

## Odluka korisnika (2026-12-21)
Vidi clarifications/FUNKCIONALNE-ODLUKE.md, „Izmjena odluke 8“. Osoblje kuca račune ručno; aplikacija ne vodi račun stola. AS-180 je povučen.

## Scope
- Ukloniti iz `src/components/staff/service-request-card.tsx` sve što je F098 dodao: iznos, „+ N porudžbina još nije poslužena“, skeleton i grešku iznosa, osvježavanje iznosa. Kartica plaćanja = naziv stola + „Plaćanje karticom“ / „Plaćanje gotovinom“ + vrijeme + „Riješeno“ (kao poziv konobara), poseban zvuk ostaje (F097).
- Ukloniti `src/lib/staff/table-total.ts`, prevode samo za iznos (sr, en), tip u database.types.ts.
- Bazu: nova migracija koja briše `public.table_payment_total(uuid)` (`drop function if exists`), primijeniti i na živu bazu kroz MCP i provjeriti da je nema. Ne mijenjati staru migraciju.
- Testove AS-180 (unit, live, e2e `AS-180-guest-payment-total.spec.ts`) ukloniti i zamijeniti testovima AS-190: kartica plaćanja nema nikakav iznos ni „€“; poziv konobara i plaćanje rade kao prije; e2e (gost zatraži plaćanje → osoblje vidi sto i način, bez iznosa) na oba projekta. Ažurirati REQUIRED_SPECS i njegov test (ukloniti stari naziv, dodati novi).
- Ostali dijelovi (F058, F059, F097) i njihovi testovi moraju i dalje proći.

## Clarified implementation (naslijeđeno od F058)
Vidi features/F058-staff-service-requests.md, „Clarified implementation“ i „Follow-up decisions“.

## Definition of done
- Unit + e2e za AS-190; nijedan trag iznosa u kartici; funkcija ne postoji u živoj bazi.
- Pun `npm test`, tsc, eslint, CI (verify i e2e) zeleni.
- Bez zaostalih test podataka u živoj bazi.

## Dopuna orkestratora (pregled F163) — OBAVEZNO, uradi PRVO
`tests/helpers/live-global-setup.ts` (teardown) briše venues i auth korisnike iz ŽIVE baze samo po regexu `[a-z0-9]{7,9}<tag>[a-z0-9]{2}(?![a-z0-9])`, bez lijevog sidra i bez test prefiksa. Pravi korisnik čiji email lokalni dio slučajno ima tih ~12 alfanumeričkih znakova (npr. "imeprezime5@...") biće obrisan kad se nasumični 3-znakovni tag poklopi (~1/46656 po puštanju), isto za naziv pravog lokala. To je neprihvatljivo na produkcijskoj bazi.
Popravka: korisnika brisati SAMO ako email počinje sa `test-` I završava se na `@example.invalid` ili `@x.test` I sadrži sufiks sa tag-om ovog puštanja; lokal brisati SAMO ako mu je vlasnik (owner) takav test korisnik ovog puštanja ILI mu naziv počinje sa `test` (bez obzira na velika slova) i sadrži sufiks sa tag-om. Dodaj unit test sa primjerima: pravi email (bez test- prefiksa) i pravi naziv lokala koji sadrže poklapajući niz NE smiju biti izabrani za brisanje; test zapisi ovog puštanja moraju. Izdvoji izbor u čistu funkciju radi testiranja. Isto provjeri u `scripts/report-stale-test-data.mjs` (samo izvještava, ali neka koristi isto pravilo).
