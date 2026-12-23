# F181: Kontakt email: signal greške, timeout, stvarno slanje (M8 scr. FU-1)

**Milestone:** M8
**Estimated worker time:** 30 minutes
**Depends on:** F085
**Tag:** [CLARIFIED-AUTO] (M8 scrutiny pass 1, FU-1; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-015

## Scope (iz milestones/M8-scrutiny.md)
**FU-1 (major, AS-015): contact email delivery signal and proof.** In `submitContact`, read the `sendContactEmail` result. Report `not_configured` and `send_failed` to Sentry as a tagged event with no personal data, so a misconfigured production environment is visible. Add a startup/build-time server env check that warns when CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL or RESEND_API_KEY is missing in production. Add a timeout (around 5 s, AbortSignal or Promise.race) around the Resend call, so a hang cannot turn a stored message into an error response that makes the visitor resend. Document in tech-decisions/README that the resend.dev sender only delivers to the Resend account owner, or verify a domain. Done when: a unit test asserts Sentry is called on `not_configured`, and one real send is performed against the configured inbox, with delivery recorded as evidence (M8 UX or M9 deploy check).

## Odluka orkestratora (AUTONOMNA)
Korisnik je odobrio sve radnje ('odobravam sve'). Jedno stvarno slanje se radi na adresu iz CONTACT_TO_EMAIL (korisnikov sopstveni inbox, već podešen u .env) — dokaz je Resend API id/status poruke u handoff-u (bez prikaza adrese). Ako je pošiljalac na resend.dev domenu, zapisati u tech-decisions da je prije objave potrebna verifikovana domena (korisnička radnja u Resend/DNS) i dodati to u spisak za kraj misije.

## Definition of done
- Sve stavke iz Scope urađene; novi testovi padaju bez popravke (dokaz u handoff-u); live migracije (ako ih ima) = tačno jedan unos po repo fajlu; puni suite + CI zeleni; bez zaostalih test podataka.
