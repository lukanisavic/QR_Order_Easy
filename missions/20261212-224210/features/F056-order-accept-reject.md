# F056: Prihvatanje i odbijanje porudžbine

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F052, F050

## Assertion IDs covered
- AS-129: Zaposleni može prihvatiti porudžbinu (status Primljeno) i bilježi se koji zaposleni je prihvatio.
- AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.

## Draft scope
- Dugme Prihvati (bilježi zaposlenog)
- Dugme Odbij sa obaveznim razlogom

## Files (approximate)
src/components/staff/order-actions.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F056-clarification.md)

- Način: Server komponenta za čitanje + Server Actions za izmjene (zod + provjera uloge), klijentske komponente samo za interakciju
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Akcija < 500 ms (p95), ekran < 2 s
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Potvrde brisanja: Dijalog potvrde za svako brisanje
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi komponenti i server akcija + Playwright tok kroz panel — pokriva:
  - AS-129: Zaposleni može prihvatiti porudžbinu (status Primljeno) i bilježi se koji zaposleni je prihvatio.
  - AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

- Napomena orkestratora (2026-12-17, iz F050): promjene statusa ISKLJUČIVO preko rpc public.set_order_status(order_id, new_status, reason) (migracija 20261217140000; trigger odbija preskakanje/vraćanje/izlaz iz završenog statusa; odbijanje traži razlog 1–300 znakova). Mapirati ključeve grešaka (npr. not_found) u srpski tekst. Pravila u src/lib/orders/status.ts.

## Dopuna orkestratora (2026-12-20, M5 UX)
- Serverska pravila su već potvrđena (razlog odbijanja obavezan; nema preskakanja ni vraćanja statusa). Ovdje pokriti stranu osoblja u ekranu za AS-130/AS-131, uključujući poruku kad server odbije jer je drugi zaposleni već promijenio status.

## Dopuna orkestratora (2026-12-20, iz pregleda baze)
- Potvrđeno u živoj bazi: `private.profiles_guard()` štiti role/venue_id/username, ali NE display_name, a `orders_snapshot_staff_names` upisuje display_name u accepted_by_name. Zaposleni zato može prihvatiti porudžbinu pod tuđim ili praznim imenom. Nova migracija (sortirana poslije svih postojećih, primijenjena i live): korisnik koji nije superadmin ne može promijeniti ni display_name (u aplikaciji to niko ne koristi); prazno ime ili samo praznine u snimku imena → koristiti username. Service ključ (auth.uid() je null) i dalje smije mijenjati ime, zbog upravljanja zaposlenima u M7. Živi testovi: pokušaj promjene imena je odbijen; accepted_by i accepted_by_name su tačni.
- Dugmad su na kartici porudžbine (samo pending). Dok se zahtjev šalje dugmad te kartice su zaključana; dvostruki klik ne pravi grešku. Poslije uspjeha kartica se ažurira odmah iz odgovora/ponovnog čitanja, bez čekanja Realtime-a.
- `invalid_transition` i `not_found`: jasna poruka da je porudžbinu već obradio neko drugi, i osvježiti karticu. Greška mreže: poruka i mogućnost ponovnog pokušaja; uneseni razlog se ne gubi.
- Odbijanje: dijalog sa obaveznim razlogom (do 300 znakova), dugme onemogućeno dok je razlog prazan; gost vidi taj razlog.
