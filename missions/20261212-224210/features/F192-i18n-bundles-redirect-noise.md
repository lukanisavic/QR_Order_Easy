# F192: Prevodi po oblastima + NEXT_REDIRECT šum u dev logu (F191 FU)

**Milestone:** M9
**Estimated worker time:** 30 minutes
**Depends on:** F178
**Tag:** [CLARIFIED-AUTO] (follow-up F191 PARTIAL-dio; nasljeđuje F191 → F124 i roditeljske clarification-e)

## Assertion IDs covered
- AS-035

## Scope (iz handoffs/F191-handoff.md, Out-of-scope)
1. Per-area translation bundles: klijentu slati samo poruke oblasti koja se prikazuje (gost / osoblje / vlasnik / admin / landing) umjesto cijelog rječnika, bez promjene vidljivog teksta (sr/en).
2. NEXT_REDIRECT šum u dev logu: redirect() iz server akcija/stranica ne smije se hvatati i logovati kao greška (try/catch koji guta redirect → koristiti unstable_rethrow ili izvaditi redirect iz try bloka); provjeriti da Sentry ne dobija NEXT_REDIRECT događaje.
3. Pokrenuti e2e specove koje je F191 izmijenio (/odbijen) lokalno barem jednom.
4. (iz F155 handoff Out-of-scope) Razlog odbijanja porudžbine (AS-130): dužina se na klijentu broji u UTF-16 jedinicama, a u bazi u znakovima — uskladiti (brojati znakove/code points i na klijentu i u server akciji), test sa emoji razlogom na granici limita.

## Definition of done
- Testovi sa ID-em asercije (npr. poruke po oblasti ne sadrže ključeve drugih oblasti; redirect se ne loguje), puni suite + lint + typecheck zeleni, CI zelen na SHA, bez test podataka u živoj bazi.
- Ako je promjena bundle-a prerizična za vidljivi tekst: uraditi samo stavke 2–3 i obrazložiti u handoff-u (AUTONOMOUS_DECISION), Status COMPLETE.
