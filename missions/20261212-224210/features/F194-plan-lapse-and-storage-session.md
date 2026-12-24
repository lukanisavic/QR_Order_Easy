# F194: Istek plaćenog plana, trial pri ponovnom uključenju, storage + opozvana sesija (F133 FU)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F193
**Tag:** [CLARIFIED-AUTO] (follow-up F133 Out-of-scope; nasljeđuje F133 → F128–F131 i roditeljske clarification-e)

## Assertion IDs covered
- AS-046, AS-049, AS-040

## Scope (iz handoffs/F133-handoff.md, Out-of-scope)
1. Status "active" nakon isteka `paid_until`: utvrditi kako ostatak aplikacije tretira istekli plaćeni plan (spec/clarification M3: šta gost/vlasnik vidi po isteku). Ako je po spec-u isteklo = kao istekla proba, primijeniti to (u provjeri pristupa i/ili listi „ističe uskoro"), sa testom. Ako je postojeće ponašanje već po spec-u (npr. superadmin ručno isključuje), samo dokumentovati AUTONOMOUS_DECISION + test koji to fiksira.
2. Ponovno uključenje na trial: ne smije zadržati stari, već istekli `trial_ends_at` (ili jasno dokumentovati i testirati ponašanje po spec-u).
3. Storage bucket politike: opozvana sesija (session_alive) ne smije moći upload/izmjenu slika — dodati isti uslov na storage.objects politike za authenticated (migracija po supabase/migrations/README.md, primijeniti preko MCP), live test sa starim tokenom posle resetovanja lozinke. Gost (anon) čitanje javnih slika mora i dalje raditi.
4. (iz F139 handoff Out-of-scope) Brisanje cijelog lokala (superadmin) treba da ukloni i slike kategorija/proizvoda/logo tog lokala iz Storage-a (ili dokumentovati da postoji drugi mehanizam čišćenja), sa testom.

## Definition of done
- Testovi sa ID-em asercije, puni suite + lint + typecheck zeleni, CI zelen na SHA, živa baza čista (samo Caffe Bar Demo + 3 naloga, bez test objekata u storage-u).
