# F159: Pouzdano ponovno slanje i usklađeni tabovi (M5 scr. FU-10)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F158
**Follow-up of:** F148, F151, F157 (milestones/M5-scrutiny.md, 2. prolaz)

## Assertion IDs covered
- AS-106: Korpa prikazuje stavke, količine, napomene i ukupnu cijenu.
- AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.
- AS-110: Nakon slanja gost može dodati nove proizvode i poslati dodatnu porudžbinu za isti sto.
- AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.

## Problem (reprodukovano u scrutiny-ju, 2. prolaz)
1. Opšta napomena porudžbine je samo u React stanju, a ulazi u otisak ključa. Napomena + slanje + izgubljen odgovor + osvježavanje = novi ključ, pa se upiše druga porudžbina.
2. Slanje + izgubljen odgovor + gost ukloni stavku i ponovo je doda u roku od 10 min = isti ključ, pa gost vidi „poslato“ a ništa novo nije upisano.
3. Dva taba sa različitim verzijama menija beskonačno prepisuju zajedničku korpu (cijena treperi).
4. Stara greška ostaje prikazana i kad se korpa promijeni. Ako se skladište može čitati ali ne i pisati, ključ iz memorije se ne koristi.

## Clarified implementation (odluka orkestratora)
- Opštu napomenu čuvati u localStorage po stolu, uz korpu; stari format korpe i dalje mora da se učita. Brisati je poslije uspješnog slanja.
- Kad gost sam isprazni korpu (uklanjanjem ili smanjenjem na 0), obrisati ključ pokušaja. Ne brisati ga zbog početnog praznog stanja prije učitavanja korpe.
- Poslije greške mreže poruka mora pošteno reći da ne znamo da li je porudžbina stigla i uputiti na „Moje porudžbine“, sa dugmetom koje ih otvara. Neizmijenjeno ponovno slanje zadržava isti ključ (ne duplira).
- Naziv i cijenu iz menija primijeniti samo pri prikazu i slanju (izvedena vrijednost, `refreshFromMenu` bez upisa u stanje/localStorage). Ukloniti efekat koji upisuje osvježene stavke. `expectedPrices` i dalje su cijene koje gost vidi.
- Grešku obrisati kad se promijeni sadržaj korpe ili napomena; osim poruke price_changed koja mora ostati vidljiva dok gost sam nešto ne promijeni.
- `getAttemptKey`: kad upis ne uspije, koristiti ključ iz memorije i pri sljedećem čitanju.
- Bez izmjena baze. Tekstovi u messages/sr.json (i en.json radi parnosti), gost preko gt().
- Testovi reprodukcije kontrolora (samo za čitanje, mogu biti obrisani): scratchpad/repro/idem.test.tsx i tabs.test.tsx; detalji u milestones/M5-scrutiny.md, 2. prolaz, FU-10.

## Definition of done
- Test za svaku navedenu situaciju, sa ID-jem tvrdnje u nazivu; novi testovi padaju na starom kodu.
- lint, typecheck, `npm test` zeleni (grane >= 90%); CI oba joba (verify, e2e) i korak dokaza zeleni na push-ovanom commitu.
- Nema novih zaostalih test podataka u živoj bazi.
