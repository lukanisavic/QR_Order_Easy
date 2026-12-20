# F058: Pozivi konobara i plaćanje u listi

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F052, F049

## Assertion IDs covered
- AS-133: Poziv konobara i zahtjev za plaćanje (kartica/keš) pojavljuju se u listi porudžbina sa nazivom stola, posebno označeni i sa zvučnim signalom.
- AS-134: Zaposleni može označiti poziv konobara ili zahtjev za plaćanje kao riješen.

## Draft scope
- Posebno označene stavke sa nazivom stola i vrstom (konobar/kartica/keš)
- Zvuk pri dolasku
- Dugme Riješeno

## Files (approximate)
src/components/staff/service-request-card.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F058-clarification.md)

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
  - AS-133: Poziv konobara i zahtjev za plaćanje (kartica/keš) pojavljuju se u listi porudžbina sa nazivom stola, posebno označeni i sa zvučnim signalom.
  - AS-134: Zaposleni može označiti poziv konobara ili zahtjev za plaćanje kao riješen.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20, iz pregleda F057) — prvo ispraviti ove dvije greške, svaku sa testom koji bez ispravke pada
1. **Lažna poruka „već obradio neko drugi“** (`src/components/staff/order-actions.tsx`): pri sopstvenom odbijanju Realtime događaj može stići prije odgovora akcije; kartica se ukloni dok je `openRef` true a `selfDone` još false, pa zaposleni dobije poruku o grešci za svoju uspješnu radnju. Dok je sopstveni zahtjev u toku, uklanjanje kartice ne smije prikazati tu poruku (ishod javlja sam zahtjev). Test: kartica nestane dok je rejectOrderAction u toku, pa akcija uspije → samo poruka o uspjehu.
2. **Porudžbina može trajno nestati sa ekrana** (`src/components/staff/staff-orders-provider.tsx`, `noteGone` u `src/lib/staff/orders.ts`): kad `fetchOrderById` vrati null, porudžbina se trajno označi kao nestala. RLS vraća 0 redova bez greške i kad je sesija trenutno neispravna ili lokal privremeno nije aktivan, pa je ni kasnija učitavanja liste više ne vrate do osvježavanja stranice. Null ne smije biti trajan: učitavanje liste koje je POČELO poslije toga i sadrži porudžbinu mora je vratiti. Stariji odgovor (počeo ranije) i dalje je ne smije oživjeti. Pravo brisanje (onDelete) može ostati trajno.

## Dopuna orkestratora — pozivi i plaćanje
- Živa baza (provjereno): `service_requests` je u publikaciji supabase_realtime; kolone resolved_at, resolved_by, resolved_by_name; UPDATE politika dozvoljava zaposlenom lokala izmjenu; postoji trigger `service_requests_guard_trg`. Provjeriti kroz MCP šta trigger tačno štiti: zaposleni direktnim pozivom API-ja ne smije upisati tuđe resolved_by/resolved_by_name, mijenjati sto/vrstu/vrijeme, ni poništiti riješeno. Ako nešto od toga prolazi, zatvoriti migracijom i živim testom. Ime rješavača: display_name, a ako je prazan username (kao orders_snapshot_staff_names).
- Koristiti postojeći StaffOrdersProvider / Realtime kanal i isto pravilo: riješen zahtjev ne smije oživjeti starijim odgovorom; rezervno učitavanje na 30 s i oznaka prekida važe i za zahtjeve. Dva zaposlena istovremeno kliknu Riješeno → drugi dobija jasnu poruku, bez greške.
- Zvuk ide kroz postojeći motor i poštuje isključen zvuk i jačinu. Poseban zvuk radi F097, iznos za plaćanje F098; ovdje ih ne raditi, ali ostaviti da se zvuk bira po vrsti.
- Zatečeni zahtjevi pri otvaranju stranice ne puštaju zvuk; novi puštaju tačno jednom.
- „Riješeno“ nije brisanje; dijalog potvrde nije potreban.
