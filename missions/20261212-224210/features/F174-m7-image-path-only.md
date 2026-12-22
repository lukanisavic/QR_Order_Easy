# F174: Slike čuvati kao putanju u Storage-u (M7 scr.2 FU-5)

**Milestone:** M7
**Estimated worker time:** 30 minutes
**Depends on:** F173
**Tag:** [CLARIFIED-AUTO] (M7 scrutiny pass 2, FU-5; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-156, AS-067, AS-068

## Scope (iz milestones/M7-scrutiny.md, FU-5)
**FU-5: Pin image URLs to this project's Storage host (AS-156, AS-067). Replaces the incomplete F171/F173 fix.**
- Owners must not be able to store a URL on a foreign host in `venues.logo_url` or `categories.image_url`.
- Hard-coding a host breaks local and CI, so use one of two env-safe designs:
  - (a) Store only the storage path (`<venue_id>/logo/<uuid>.<ext>`, `<venue_id>/categories/<category_id>-<uuid>.<ext>`, or `/galerija/<key>.webp`). Build the public URL in the app and in `get_guest_menu`, then tighten the CHECKs to path-only patterns.
  - (b) Store the expected public prefix in a per-environment DB setting written by migration or seed (for example a `private.app_settings` row), and compare the URL prefix to it in the CHECK or a trigger.
- Add live tests where an owner's direct update with `https://evil.example/storage/v1/object/public/venue-images/<own_venue_id>/logo/<uuid>.png` is rejected, and the same for the category form with its own category id. The normal upload and gallery flows must still pass.
- Also add a unit test asserting that the SQL gallery whitelist equals the keys in `src/lib/menu/gallery.ts`.


## Odluka orkestratora (AUTONOMNA)
Izabrana opcija (a): u bazi se čuva samo putanja (`<venue_id>/logo/<uuid>.<ext>`, `<venue_id>/categories/<category_id>-<uuid>.<ext>`, `/galerija/<key>.webp`); javni URL gradi aplikacija i get_guest_menu. Razlog: nema host-a koji se razlikuje po okruženju, a live baza ima 0 ne-null logo/slika redova pa migracija podataka nije potrebna (provjeriti ponovo prije primjene; ako ima redova, prevesti URL→putanju u istoj migraciji). CHECK-ovi iz F171/F173 se zamjenjuju path-only obrascima.

## Definition of done
- Sve stavke iz Scope urađene, testovi sa ID-jevima tvrdnji, dokaz da novi testovi padaju bez popravke, live migracije = tačno jedan unos po repo fajlu, puni suite + CI zeleni, bez zaostalih test podataka.
