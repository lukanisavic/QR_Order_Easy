# Odobreni ekrani (korisnik: „odobravam izgled“, 2026-12-25)

Izvor istine za izgled. Pravila su u `../design-decisions.md` (sekcija „Dopune“ ima prednost).

| Fajl | Ekran |
|---|---|
| Main | meni gosta: sve cjeline (piće/hrana, spisak, korpa, moje, konobar, plati) i njihova logika |
| Hrana, Spisak, Korpa | ista komponenta Main u drugom početnom stanju |
| Pocetna | početna stranica, uključujući animacije i zaglavlje na telefonu |
| Logo, Ucitavanje | logo kao SVG i animacija učitavanja |
| Konobar, KonobarTelefon | panel osoblja |
| Vlasnik | panel vlasnika; stil i za superadmina i ostale stranice panela |

Format: HTML sa inline stilovima; `{{x}}` su vrijednosti iz klase na dnu fajla, `sc-for`/`sc-if` su petlja/uslov, `dc-import` ubacuje drugi fajl. Ne kopirati format u aplikaciju, već prenijeti mjere, boje i raspored u postojeće React/Tailwind komponente. `/_blob/...` slike ne postoje u aplikaciji: koristiti `public/galerija`. Brojevi, artikli i porudžbine su izmišljeni primjeri.
