# Plan — QR Order Easy

_Nacrt. Svaki dio (feature) se detaljno razjašnjava u fazi `/mission-tasks`. Detalji svakog dijela: `features/F<NNN>-<slug>.md`._

Ukupno: 9 faza (milestone), 105 dijelova, 189 tvrdnji (AS-171..AS-189 dodate nakon odobrenja, iz funkcionalnih odluka).

## M1 — Temelj  — GREEN (scrutiny ✓ 2. prolaz, ux ✓)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F001 | Kostur Next.js projekta [CLARIFIED] [COMPLETE] | 30 | — | AS-169 |
| F002 | shadcn/ui i narandžasto-tamna tema [CLARIFIED] [COMPLETE] | 30 | F001 | AS-020 |
| F003 | Vitest, pokrivenost i Playwright [CLARIFIED] [COMPLETE] | 30 | F001 | AS-165 |
| F004 | Supabase klijenti i proxy za sesiju [CLARIFIED] [COMPLETE] | 30 | F001 | AS-036 |
| F005 | Višejezičnost (next-intl) — srpski podrazumijevano [CLARIFIED] [COMPLETE] | 30 | F001 | AS-162, AS-002 |
| F006 | Praćenje grešaka (Sentry) [CLARIFIED] [COMPLETE] | 15 | F001 | AS-167 |
| F007 | Objava na Vercel sa GitHub-a [CLARIFIED] [COMPLETE] | 15 | F001 | AS-168 |
| F106 | Čista instalacija paketa i global-error (follow-up F006) [CLARIFIED] [COMPLETE] | 30 | F006 | AS-169, AS-167 |
| F107 | Popravka proxy filtera i no-cache zaglavlja (M1 scrutiny FU-1) [CLARIFIED] [COMPLETE] | 30 | F004 | AS-036 |
| F108 | GitHub Actions provjera + AS-169 test koji pokreće build (FU-2) [CLARIFIED] [COMPLETE] | 30 | F106 | AS-169 |
| F109 | Provjera boja u browseru, dark varijanta, tema toasta, sr-Latn (FU-3 + FU-6) [CLARIFIED] [COMPLETE] | 45 | F002 | AS-020, AS-002 |
| F110 | Pravi testovi za Sentry i objavu na Vercel (FU-4 + FU-5) [CLARIFIED] [COMPLETE] | 45 | F007 | AS-167, AS-168 |
| F111 | Čišćenje .gitignore i praznog e2e testa (FU-7) [CLARIFIED] [COMPLETE] | 15 | F003 | AS-165 |

## M2 — Baza i autentikacija  — GREEN (scrutiny ✓ 4. prolaz, ux ✓)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F008 | Tabele lokala i korisničkih profila [CLARIFIED] [COMPLETE] | 30 | F004 | AS-062 |
| F009 | Tabele kategorija i proizvoda [CLARIFIED] [COMPLETE] | 30 | F008 | AS-058 |
| F010 | Tabele stolova, porudžbina i poziva [CLARIFIED] [COMPLETE] | 45 | F009 | AS-057, AS-059 |
| F011 | RLS pravila za sve tabele [CLARIFIED] [COMPLETE] | 45 | F010 | AS-057, AS-058, AS-059, AS-062, AS-081 |
| F012 | Automatski testovi izolacije podataka [CLARIFIED] [COMPLETE] | 45 | F011 | AS-057, AS-058, AS-059, AS-060, AS-061, AS-062, AS-081 |
| F013 | Registracija vlasnika [CLARIFIED] [COMPLETE] | 45 | F011, F002, F005 | AS-024, AS-025, AS-026, AS-027, AS-028 |
| F014 | Ekran „Čeka se odobrenje“ [CLARIFIED] [COMPLETE] | 15 | F013 | AS-029, AS-045 |
| F015 | Prijava korisničkim imenom ili emailom [CLARIFIED] [COMPLETE] | 45 | F013 | AS-030, AS-031, AS-032 |
| F016 | Preusmjeravanje po ulozi i zaštita stranica [CLARIFIED] [COMPLETE] | 30 | F015 | AS-034, AS-035, AS-036, AS-037, AS-038 |
| F017 | Blokada za isključene lokale [CLARIFIED] [COMPLETE] | 15 | F016 | AS-039 |
| F018 | Promjena sopstvene lozinke [CLARIFIED] [COMPLETE] | 15 | F016 | AS-161 |
| F019 | Izbor jezika panela (srpski/engleski) [CLARIFIED] [COMPLETE] | 15 | F016, F005 | AS-162, AS-163 |
| F113 | CI ponovo zelen sa pravom bazom (M2 scrutiny FU-1) [CLARIFIED] [COMPLETE] | 45 | F019 | AS-057, AS-058, AS-059, AS-062, AS-081, AS-024, AS-029, AS-162 |
| F114 | Status lokala u RLS pravilima (FU-2) [CLARIFIED] [COMPLETE] | 45 | F113 | AS-039, AS-029, AS-045, AS-057, AS-058, AS-059 |
| F115 | Popunjavanje rupa u testovima izolacije (FU-3) [CLARIFIED] [COMPLETE] | 45 | F114 | AS-058, AS-059, AS-057, AS-062, AS-081 |
| F116 | Testovi pravog gate-a (FU-4) [CLARIFIED] [COMPLETE] | 30 | F114 | AS-029, AS-039, AS-045 |
| F117 | Jednak trošak neuspjele prijave (FU-5) [CLARIFIED] [COMPLETE] | 15 | F113 | AS-032 |
| F118 | Dokaz da promjena lozinke radi (FU-6) [CLARIFIED] [COMPLETE] | 30 | F113 | AS-161 |
| F119 | Robusno pamćenje jezika (FU-7) [CLARIFIED] [COMPLETE] | 30 | F113 | AS-163, AS-162 |
| F120 | Ojačavanje registracije (FU-8) [CLARIFIED] [COMPLETE] | 15 | F113 | AS-024, AS-025, AS-026, AS-027 |
| F121 | Testovi premještanja reda koje zaustavlja samo RLS (M2 scr. 2 FU-1) [CLARIFIED] [COMPLETE] | 30 | F120 | AS-058 |
| F122 | venue_is_live u profiles_select + potpuni testovi neaktivnog lokala (FU-2) [CLARIFIED] [COMPLETE] | 45 | F121 | AS-039, AS-029, AS-045 |
| F123 | Rollback greške, ograničenje registracije, dijeljeni throttle (FU-3) [CLARIFIED] [COMPLETE] | 45 | F122 | AS-024, AS-025, AS-032 |
| F125 | Strogi testovi upisa za neaktivan lokal (M2 scr. 3 FU-1) [CLARIFIED] [COMPLETE] | 45 | F123 | AS-029, AS-039, AS-045 |

## M3 — Superadmin panel  — GREEN (scrutiny ✓ 2. prolaz, ux ✓; AS-048 QR dio otvoren do M5)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F020 | Nalog superadmina [CLARIFIED] [COMPLETE] | 15 | F016 | AS-037 |
| F127 | Next.js upozorenja pri prerenderu (M2 UX) [CLARIFIED] [COMPLETE] | 30 | F020 | AS-169, AS-030 |
| F021 | Kartice svih lokala i pretraga [CLARIFIED] [COMPLETE] | 30 | F020 | AS-041, AS-042, AS-056 |
| F022 | Odobravanje i odbijanje lokala [CLARIFIED] [COMPLETE] | 30 | F021 | AS-043, AS-044, AS-045 |
| F023 | Isključivanje, uključivanje i „Aktivan (plaćen)“ [CLARIFIED] [COMPLETE] | 30 | F022 | AS-046, AS-048, AS-049 |
| F024 | Superadmin kreira lokal sa vlasnikom [CLARIFIED] [COMPLETE] | 30 | F022 | AS-050 |
| F025 | Superadmin postavlja novu lozinku vlasniku [CLARIFIED] [COMPLETE] | 15 | F021 | AS-040 |
| F026 | Lista proba koje ističu za 7 dana [CLARIFIED] [COMPLETE] | 15 | F021 | AS-053 |
| F128 | Dokaz da lokal radi poslije ponovnog uključivanja (M3 scr. #1) [CLARIFIED] [COMPLETE] | 30 | F026 | AS-048 |
| F129 | Pravila prelaza statusa lokala (#2) [CLARIFIED] [COMPLETE] | 45 | F128 | AS-049, AS-046 |
| F130 | Odjava vlasnika poslije admin promjene lozinke (#3) [CLARIFIED] [COMPLETE] | 30 | F129 | AS-040 |
| F131 | Test curenja pri redirectu i zaštita po stranici (#5) [CLARIFIED] [COMPLETE] | 45 | F130 | AS-037, AS-169, AS-038 |

## M4 — Meni, stolovi i QR (vlasnik)  — GREEN (scrutiny ✓ 3. prolaz, ux ✓; gostove polovine AS-066/072/074/075/092/093 otvorene do M5)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F027 | Okvir panela vlasnika i navigacija [CLARIFIED] [COMPLETE] | 30 | F016, F002 | AS-038 |
| F028 | Kategorije: dodaj, izmijeni, obriši [CLARIFIED] [COMPLETE] | 30 | F027, F009 | AS-063, AS-064, AS-065 |
| F029 | Redosljed kategorija [CLARIFIED] [COMPLETE] | 15 | F028 | AS-066 |
| F030 | Upload slike kategorije [CLARIFIED] [COMPLETE] | 30 | F028 | AS-067, AS-069 |
| F031 | Ugrađena galerija slika kategorija [CLARIFIED] [COMPLETE] | 45 | F028 | AS-068, AS-170 |
| F032 | Proizvodi: dodaj, izmijeni, obriši [CLARIFIED] [COMPLETE] | 45 | F028 | AS-070, AS-071, AS-073, AS-076 |
| F033 | Promjena cijene i sakrivanje proizvoda [CLARIFIED] [COMPLETE] | 30 | F032 | AS-072, AS-074, AS-075 |
| F034 | Stolovi: dodaj jedan ili više, preimenuj, obriši [CLARIFIED] [COMPLETE] | 30 | F027, F010 | AS-082, AS-083, AS-084, AS-095 |
| F035 | Stabilan token i QR adresa stola [CLARIFIED] [COMPLETE] | 30 | F034 | AS-085, AS-086, AS-096 |
| F036 | Preuzimanje QR koda kao PNG [CLARIFIED] [COMPLETE] | 15 | F035 | AS-088, AS-089 |
| F037 | PDF svih QR kodova za štampu [CLARIFIED] [COMPLETE] | 45 | F035 | AS-090, AS-091 |
| F038 | Deaktivacija i aktivacija QR koda [CLARIFIED] [COMPLETE] | 15 | F035 | AS-092, AS-093 |
| F039 | Superadmin uređuje meni bilo kog lokala [CLARIFIED] [COMPLETE] | 30 | F032, F021 | AS-054 |
| F099 | Potvrda brisanja kategorije sa brojem proizvoda [CLARIFIED] [COMPLETE] | 15 | F028, F032 | AS-181 |
| F100 | Zabrana brisanja stola sa aktivnom porudžbinom [CLARIFIED] [COMPLETE] | 15 | F034, F010 | AS-182 |
| F101 | Najviše 50 stolova odjednom [CLARIFIED] [COMPLETE] | 15 | F034 | AS-183 |
| F134 | Upload slike do 5 MB (M4 scr. #1) [CLARIFIED] [COMPLETE] | 30 | F101 | AS-067, AS-069 |
| F135 | Orijentacija QR u PDF-u + test teksta kartice (#2) [CLARIFIED] [COMPLETE] | 30 | F134 | AS-090, AS-091 |
| F136 | Nepromjenjiv token stola i obavezan SITE_URL (#3) [CLARIFIED] [COMPLETE] | 30 | F135 | AS-086, AS-085, AS-096 |
| F137 | Redosljed u transakciji + svjež broj proizvoda (#4+#5) [CLARIFIED] [COMPLETE] | 30 | F136 | AS-066, AS-181 |
| F138 | Upload slike koji radi i na Vercelu (4,5 MB limit) [CLARIFIED] [COMPLETE] | 45 | F137 | AS-067, AS-069 |
| F140 | Upload slike radi u Safariju/iPhoneu (M4 scr.2 #1) [CLARIFIED] [COMPLETE] | 45 | F138 | AS-067, AS-069 |
| F141 | Provjere unutar reorder RPC funkcije (M4 scr.2 #2) [CLARIFIED] [COMPLETE] | 30 | F140 | AS-066 |
| F142 | Test da tekst kartice stiže u PDF (M4 scr.2 #3) [CLARIFIED] [COMPLETE] | 30 | F144 | AS-091 |
| F143 | Reorder: redosljed migracija + live test (dopuna F141) [CLARIFIED] [COMPLETE] (PARTIAL, dovršeno u F144) | 30 | F141 | AS-066 |
| F144 | Vratiti imena migracija (CI pao poslije F143) [CLARIFIED] [COMPLETE] | 20 | F143 | AS-066 |

## M5 — Meni za gosta i slanje porudžbina  — GREEN (scrutiny ✓ 2. prolaz, ux ✓; AS-079 i strana osoblja za AS-130/131 otvorene do M6)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F040 | Otvaranje menija preko QR tokena [CLARIFIED] [COMPLETE] | 30 | F035, F038 | AS-087, AS-094, AS-097, AS-047, AS-092, AS-116, AS-117 |
| F041 | Logo i boja lokala na meniju [CLARIFIED] [COMPLETE] | 15 | F040 | AS-098 |
| F042 | Kartice kategorija sa slikom [CLARIFIED] [COMPLETE] | 30 | F040 | AS-099, AS-101 |
| F043 | Lista proizvoda kategorije [CLARIFIED] [COMPLETE] | 30 | F042 | AS-100, AS-079, AS-076 |
| F044 | Korpa: dodaj, količina, ukloni, čuvanje [CLARIFIED] [COMPLETE] | 30 | F043 | AS-102, AS-103, AS-104, AS-107 |
| F045 | Napomene na stavkama i pregled korpe [CLARIFIED] [COMPLETE] | 30 | F044 | AS-105, AS-106 |
| F046 | Slanje porudžbine (serverska provjera) [CLARIFIED] [COMPLETE] | 45 | F045, F011 | AS-108, AS-109, AS-118, AS-120, AS-121, AS-077, AS-078 |
| F047 | Dodatne porudžbine i „moje porudžbine“ [CLARIFIED] [COMPLETE] | 30 | F046 | AS-110, AS-113, AS-060 |
| F048 | Status porudžbine uživo za gosta [CLARIFIED] [COMPLETE] | 30 | F047 | AS-111, AS-112 |
| F049 | Pozovi konobara i „Želim da platim“ [CLARIFIED] [COMPLETE] | 30 | F040, F010 | AS-114, AS-115 |
| F050 | Pravila promjene statusa na serveru [CLARIFIED] [COMPLETE] | 30 | F010 | AS-131, AS-061, AS-130 |
| F092 | Gost vidi porudžbine iz posljednja 4 sata [CLARIFIED] [COMPLETE] | 15 | F047 | AS-171 |
| F093 | Ponovni poziv konobara/plaćanja tek nakon 1 minute [CLARIFIED] [COMPLETE] | 15 | F049 | AS-172, AS-173 |
| F095 | Najviše 20 komada jednog proizvoda [CLARIFIED] [COMPLETE] | 15 | F044, F046 | AS-176 |
| F145 | Isti redosljed kategorija za gosta i vlasnika (dopuna F042) [CLARIFIED-AUTO] [COMPLETE] | 20 | F042 | AS-066 |
| F146 | Zajednički 1-min limit za plaćanje karticom i kešom (dopuna F093) [CLARIFIED-AUTO] [COMPLETE] | 20 | F093 | AS-173 |
| F147 | Testovi cooldown-a nezavisni od sata računara (M5 scr. FU-9) [CLARIFIED-AUTO] [COMPLETE] | 30 | F146 | AS-114, AS-115, AS-172, AS-173 |
| F148 | Korpa: stara potvrda, svježe cijene, obrisan proizvod (M5 scr. FU-1) [CLARIFIED-AUTO] [COMPLETE] | 45 | F147 | AS-106, AS-107, AS-109, AS-110, AS-120 |
| F156 | Stabilni UI testovi sa toast porukama (CI) [CLARIFIED-AUTO] [COMPLETE] | 30 | F148 | AS-070, AS-082, AS-083, AS-092 |
| F149 | Klik na kategoriju prikazuje njene proizvode (M5 scr. FU-2) [CLARIFIED-AUTO] [COMPLETE] | 30 | F156 | AS-100, AS-099, AS-101 |
| F150 | Razlog odbijanja ne može biti samo praznina (M5 scr. FU-3) [CLARIFIED-AUTO] [COMPLETE] | 30 | F149 | AS-130, AS-139 |
| F151 | Pouzdano slanje porudžbine (M5 scr. FU-4) [CLARIFIED-AUTO] [COMPLETE] | 45 | F150 | AS-108, AS-118, AS-120, AS-121, AS-176 |
| F152 | Tačne poruke za poziv i plaćanje (M5 scr. FU-5) [CLARIFIED-AUTO] [COMPLETE] | 30 | F151 | AS-113, AS-114, AS-115, AS-172, AS-173 |
| F153 | Posebna poruka kad se meni ne učita (M5 scr. FU-6) [CLARIFIED-AUTO] [COMPLETE] | 20 | F152 | AS-087, AS-094 |
| F157 | Rubni slučajevi slanja porudžbine (dopuna F151) [CLARIFIED-AUTO] [COMPLETE] | 30 | F153 | AS-107, AS-108, AS-176 |
| F154 | Pravi e2e testovi stranice gosta, i na mobilnom (M5 scr. FU-7) [CLARIFIED-AUTO] [COMPLETE] | 45 | F157 | AS-048, AS-066, AS-075, AS-093, AS-099, AS-101, AS-116, AS-117 |
| F158 | E2E testovi: sat računara i nazivi (dopuna F154) [CLARIFIED-AUTO] [COMPLETE] | 20 | F154 | AS-114, AS-115, AS-172, AS-173 |
| F159 | Pouzdano ponovno slanje i usklađeni tabovi (M5 scr. FU-10) [CLARIFIED-AUTO] [COMPLETE] | 45 | F158 | AS-106, AS-107, AS-110, AS-120 |
| F160 | Tačna oznaka plaćanja i kraj odbrojavanja (M5 scr. FU-11) [CLARIFIED-AUTO] [COMPLETE] | 30 | F159 | AS-115, AS-172, AS-173 |
| F161 | Testovi koji hvataju stvarne kvarove i strožiji CI dokaz (M5 scr. FU-12, FU-13) [CLARIFIED-AUTO] [COMPLETE] | 45 | F160 | AS-087, AS-094, AS-108, AS-121, AS-172, AS-173 |
| F162 | Tastatura i „nazad“ u kategorijama (M5 scr. FU-14) [CLARIFIED-AUTO] [COMPLETE] | 30 | F161 | AS-100 |

## M6 — Panel osoblja uživo  — GREEN (scrutiny ✓ 2. prolaz, ux ✓; AS-180 povučen → AS-190)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F051 | Okvir panela osoblja [CLARIFIED] [COMPLETE] | 30 | F016, F002 | AS-140, AS-038 |
| F052 | Aktivne porudžbine uživo [CLARIFIED] [COMPLETE] | 45 | F051, F046 | AS-122, AS-123 |
| F053 | „Prije X minuta“ na porudžbinama [CLARIFIED] [COMPLETE] | 15 | F052 | AS-124 |
| F054 | Zvučni signal za novu porudžbinu [CLARIFIED] [COMPLETE] | 30 | F052 | AS-125, AS-128 |
| F055 | Podešavanje zvuka i jačine [CLARIFIED] [COMPLETE] | 15 | F054 | AS-126, AS-127 |
| F056 | Prihvatanje i odbijanje porudžbine [CLARIFIED] [COMPLETE] | 30 | F052, F050 | AS-129, AS-130 |
| F057 | Pomjeranje statusa i usklađivanje panela [CLARIFIED] [COMPLETE] | 30 | F056 | AS-131, AS-132 |
| F058 | Pozivi konobara i plaćanje u listi [CLARIFIED] [COMPLETE] | 30 | F052, F049 | AS-133, AS-134 |
| F059 | Pregled stolova i automatsko oslobađanje [CLARIFIED] [COMPLETE] | 30 | F052, F058 | AS-135, AS-136 |
| F060 | Istorija posluženih porudžbina [CLARIFIED] [COMPLETE] | 15 | F057 | AS-137 |
| F061 | „Trenutno nema“ za zaposlene [CLARIFIED] [COMPLETE] | 30 | F051, F032 | AS-079, AS-080, AS-081 |
| F062 | Vlasnik vidi porudžbine i ko je radio [CLARIFIED] [COMPLETE] | 30 | F057, F027, F059, F060, F061 | AS-138, AS-139 |
| F094 | Opšta napomena za cijelu porudžbinu [CLARIFIED] [COMPLETE] | 30 | F046, F052 | AS-174, AS-175 |
| F096 | Dnevni broj porudžbine „#12“ [CLARIFIED] [COMPLETE] | 30 | F046, F052, F048 | AS-177, AS-178 |
| F097 | Poseban zvuk za poziv konobara i plaćanje [CLARIFIED] [COMPLETE] | 15 | F054, F058 | AS-179 |
| F098 | Ukupan iznos stola kod zahtjeva za plaćanje [CLARIFIED] [COMPLETE] | 30 | F058, F059 | AS-180 |
| F163 | Pouzdano lokalno puštanje svih testova (iz pregleda F094/F096) [CLARIFIED-AUTO] [COMPLETE] | 45 | F098 | AS-165 |
| F164 | Zahtjev za plaćanje bez iznosa (odluka korisnika) [CLARIFIED-AUTO] [COMPLETE] | 30 | F098 | AS-190 |
| F165 | Starost porudžbine i zvuk zahtjeva — testovi (M6 scr. FU-1, FU-3) [CLARIFIED-AUTO] [COMPLETE] | 45 | F164 | AS-124, AS-179 |
| F166 | Sto nije „slobodan“ kad pozivi nisu učitani (M6 scr. FU-2) [CLARIFIED-AUTO] [COMPLETE] | 30 | F165 | AS-136, AS-133 |
| F167 | Sitne M6 popravke (M6 scr. FU-4) [CLARIFIED-AUTO] [COMPLETE] | 45 | F165, F166 | AS-128, AS-129, AS-138, AS-139, AS-165, AS-174, AS-190 |

## M7 — Zaposleni, statistika, podešavanja i čuvanje podataka  — GREEN (scrutiny ✓ 3. prolaz, ux ✓)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F063 | Vlasnik dodaje zaposlenog [CLARIFIED] [COMPLETE] | 30 | F027, F015 | AS-143, AS-144, AS-033 |
| F064 | Lista zaposlenih, nova lozinka, uklanjanje [CLARIFIED] [COMPLETE] | 30 | F063 | AS-145, AS-146, AS-147, AS-148 |
| F065 | Naziv, logo i boja lokala [CLARIFIED] [COMPLETE] | 30 | F027, F030 | AS-155, AS-156, AS-157 |
| F066 | Preostali dani probe i upozorenje [CLARIFIED] [COMPLETE] | 15 | F027, F022 | AS-158, AS-159, AS-160 |
| F067 | Dnevna statistika koja ostaje zauvijek [CLARIFIED] [COMPLETE] | 45 | F050 | AS-142, AS-153 |
| F068 | Automatsko brisanje porudžbina starijih od 7 dana [CLARIFIED] [COMPLETE] | 15 | F067 | AS-141 |
| F069 | Statistika vlasnika [CLARIFIED] [COMPLETE] | 45 | F067, F027 | AS-149, AS-150, AS-152, AS-153 |
| F070 | Prosječno vrijeme do posluženja [CLARIFIED] [COMPLETE] | 30 | F067 | AS-151, AS-152 |
| F071 | Početna strana vlasnika (sažetak) [CLARIFIED] [COMPLETE] | 30 | F069, F070, F066 | AS-154 |
| F072 | Superadmin: statistika lokala [CLARIFIED] [COMPLETE] | 30 | F070, F069, F021 | AS-051 |
| F073 | Superadmin: zbirna statistika [CLARIFIED] [COMPLETE] | 15 | F072 | AS-052 |
| F102 | PDF: 4 kartice po A4 i logo lokala [CLARIFIED] [COMPLETE] | 30 | F037, F065 | AS-184, AS-185 |
| F103 | Izbor perioda za najprodavanije [CLARIFIED] [COMPLETE] | 15 | F069 | AS-186 |
| F104 | Datum „plaćeno do“ za plaćene lokale [CLARIFIED] [COMPLETE] | 30 | F023, F026 | AS-187, AS-188 |
| F169 | Broj porudžbina za period broji primljene porudžbine (M7 scr. FU-1) [CLARIFIED-AUTO] [COMPLETE] | 45 | F104 | AS-149, AS-154 |
| F170 | Testovi: istekla proba ne gasi lokal (M7 scr. FU-2) [CLARIFIED-AUTO] [COMPLETE] | 30 | F169 | AS-160 |
| F171 | Zaključati venues.logo_url na sopstveni Storage (M7 scr. FU-3) [CLARIFIED-AUTO] [COMPLETE] | 30 | F170 | AS-156 |
| F172 | Sitne M7 popravke i testovi (M7 scr. FU-4) [CLARIFIED-AUTO] [COMPLETE] | 45 | F171 | AS-141, AS-144, AS-146, AS-151, AS-158, AS-159, AS-184, AS-186, AS-187 |
| F173 | Zaključati URL slika kategorija/proizvoda na sopstveni Storage ili galeriju (F171 follow-up) [CLARIFIED-AUTO] [COMPLETE] | 30 | F172 | AS-067, AS-068, AS-156 |
| F174 | Slike čuvati kao putanju u Storage-u (M7 scr.2 FU-5) [CLARIFIED-AUTO] [COMPLETE] | 45 | F173 | AS-156, AS-067, AS-068 |
| F175 | Ne brisati logo koji je server već sačuvao (M7 scr.2 FU-6) [CLARIFIED-AUTO] [COMPLETE] | 30 | F174 | AS-156 |
| F176 | Statistika bez odsijecanja na 1000 redova (M7 scr.2 FU-7) [CLARIFIED-AUTO] [COMPLETE] | 30 | F175 | AS-150, AS-153 |
| F177 | Rezervisan domen osoblja + sitne M7 popravke (M7 scr.2 FU-8/9) [CLARIFIED-AUTO] [COMPLETE] | 45 | F176 | AS-144, AS-141, AS-146, AS-149, AS-154, AS-160, AS-185, AS-187, AS-188, AS-052 |

## M8 — Landing stranica  — GREEN (scrutiny ✓ 2. prolaz, ux ✓ 24/25; AS-015 isporuka potvrđena — korisnik primio probnu poruku)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F074 | Landing: raspored, navigacija, jezik [CLARIFIED] [COMPLETE] | 30 | F005, F002 | AS-001, AS-002, AS-003, AS-004, AS-023, AS-020 |
| F075 | Sopstvene SVG ikonice [CLARIFIED] [COMPLETE] | 30 | F074 | AS-021 |
| F076 | Animacija „Kako funkcioniše“ [CLARIFIED] [COMPLETE] | 45 | F075 | AS-005 |
| F077 | Sekcija „Šta dobijate“ [CLARIFIED] [COMPLETE] | 30 | F075 | AS-006 |
| F078 | Napomena: ne izdaje račune, ne zamjenjuje kasu [CLARIFIED] [COMPLETE] | 15 | F074 | AS-007 |
| F079 | Cijena, proba i način plaćanja [CLARIFIED] [COMPLETE] | 30 | F074 | AS-010, AS-011, AS-012 |
| F080 | Česta pitanja [CLARIFIED] [COMPLETE] | 30 | F074 | AS-008, AS-009 |
| F081 | Kontakt forma i čuvanje poruka [CLARIFIED] [PARTIAL→F180] [COMPLETE] | 30 | F074, F011 | AS-013, AS-014, AS-016 |
| F180 | contact_messages: delete za service_role, čišćenje test poruka (F081 follow-up) [CLARIFIED-AUTO] [COMPLETE] | 15 | F081 | AS-016 |
| F181 | Kontakt email: signal greške, timeout, stvarno slanje (M8 scr. FU-1) [CLARIFIED-AUTO] [COMPLETE] | 30 | F085 | AS-015 |
| F182 | Društvene mreže: normalizacija linkova i pravi e2e (M8 scr. FU-2) [CLARIFIED-AUTO] [COMPLETE] | 30 | F181 | AS-017, AS-018, AS-019 |
| F183 | Kontakt forma čuva unos poslije greške + submit e2e (M8 scr. FU-3) [CLARIFIED-AUTO] [COMPLETE] | 30 | F182 | AS-013, AS-014 |
| F184 | CI retry timeout + landing REQUIRED_SPECS (M8 scr. FU-4) [CLARIFIED-AUTO] [COMPLETE] | 15 | F183 | AS-020 |
| F185 | CI: install retry kao shell petlja sa timeout (M8 scr.2 FU-A) [CLARIFIED-AUTO] [COMPLETE] | 30 | F184 | AS-020 |
| F082 | Slanje kontakt poruke na email (Resend) [CLARIFIED] [COMPLETE] | 15 | F081 | AS-015 |
| F083 | Instagram, WhatsApp i Viber dugmad [CLARIFIED] [COMPLETE] | 15 | F074 | AS-017, AS-018, AS-019 |
| F084 | Superadmin: kontakt poruke [CLARIFIED] [COMPLETE] | 15 | F081, F020 | AS-055 |
| F085 | Landing na mobilnom i završno poliranje [CLARIFIED] [COMPLETE] | 30 | F076, F077, F079, F080, F083, F078, F081 | AS-022, AS-020 |
| F105 | Polja kontakt forme [CLARIFIED] [COMPLETE] | 15 | F081 | AS-189 |
| F179 | CI: e2e ne visi na playwright install (keš/container) [CLARIFIED-AUTO] [COMPLETE] | 30 | F078 | AS-020 |

## M9 — Završno: demo, testovi, brzina, objava

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F086 | Demo lokal za isprobavanje [CLARIFIED] [COMPLETE] | 30 | F031, F063, F034 | AS-164 |
| F087 | E2E: gost → osoblje → posluženo [CLARIFIED] [COMPLETE] | 45 | F062, F048 | AS-166 |
| F088 | E2E: registracija, odobrenje, isključivanje [CLARIFIED] [COMPLETE] | 45 | F023, F013 | AS-043, AS-047, AS-092 |
| F089 | Brzina menija za gosta [CLARIFIED] [COMPLETE] | 30 | F045 | AS-119 |
| F090 | Dopuna testova do 90% pokrivenosti [CLARIFIED] [COMPLETE] | 45 | F087 | AS-165 |
| F112 | Učvršćivanje Sentry/objave i čišćenje testova (M1 FU-A..FU-E) [CLARIFIED] [PARTIAL→F186,F091] [COMPLETE] | 45 | F110 | AS-167, AS-168, AS-036 |
| F186 | Ostaci F112 FU-E: CI prod server, setLocale greška, regex testovi (F112 follow-up) [CLARIFIED-AUTO] [COMPLETE] | 30 | F112 | AS-036, AS-168 |
| F124 | Sitna ojačanja M2 (M2 scr. 2 FU-4) [CLARIFIED] [PARTIAL→F187-F191] [COMPLETE] | 30 | F112 | AS-035, AS-161, AS-057 |
| F187 | Preostali test podaci + test- prefiks u testovima (F124 FU) [CLARIFIED-AUTO] [COMPLETE] | 30 | F124 | AS-161, AS-165 |
| F188 | CI install-deps pouzdan (F124 FU 9) [CLARIFIED-AUTO] [COMPLETE] | 30 | F187 | AS-020 |
| F189 | ci-rls-mutation.sh ojačanje (F124 FU 5) [CLARIFIED-AUTO] [COMPLETE] | 30 | F188 | AS-161, AS-057 |
| F190 | registerOwner siročad + DB tipovi + fixture strani redovi (F124 FU 1, 8) [CLARIFIED-AUTO] [COMPLETE] | 45 | F189 | AS-035, AS-024 |
| F191 | Ruta odbijenog vlasnika, prerender provjere, superadmin slika kategorije (F124 FU 6, 7) [CLARIFIED-AUTO] [PARTIAL→F192] [COMPLETE] | 45 | F190 | AS-035, AS-067, AS-068 |
| F126 | Atomski i pravedan throttle (M2 scr. 3 FU-2) [CLARIFIED] [COMPLETE] | 45 | F124 | AS-032, AS-024 |
| F132 | Pretraga i lista lokala na serveru (M3 scr. #6) [CLARIFIED] [COMPLETE] | 45 | F112 | AS-041, AS-056, AS-053, AS-044 |
| F133 | Ojačavanje M3 testova i opoziv tokena (M3 scr. 2) [CLARIFIED] [COMPLETE] | 45 | F132 | AS-048, AS-037, AS-038, AS-046, AS-169, AS-040 |
| F139 | Sitne M4 popravke (M4 scr. #7) [CLARIFIED] [COMPLETE] | 45 | F133 | AS-088, AS-038, AS-182 |
| F155 | Sitne M5 popravke (M5 scr. FU-8) [CLARIFIED-AUTO] [COMPLETE] | 45 | F139, F154 | AS-060, AS-070, AS-098, AS-111, AS-113, AS-116 |
| F168 | Sitne M6 popravke, 2. prolaz (M6 scr. FU-B..E) [CLARIFIED-AUTO] [COMPLETE] | 45 | F155 | AS-122, AS-127, AS-128, AS-133, AS-165, AS-190 |
| F178 | M7 scr.3 opcione popravke: javni signup, logo race, test higijena (FU-10..12) [CLARIFIED-AUTO] [COMPLETE] | 45 | F168 | AS-144, AS-156, AS-150, AS-153, AS-068 |
| F192 | Prevodi po oblastima + NEXT_REDIRECT šum (F191 FU) [CLARIFIED-AUTO] [COMPLETE] | 30 | F178 | AS-035 |
| F193 | Kontakt forma atomski throttle + e2e throttle čišćenje (F126 FU) [CLARIFIED-AUTO] [COMPLETE] | 30 | F192 | AS-013, AS-015, AS-032 |
| F194 | Istek plaćenog plana, trial pri ponovnom uključenju, storage + opozvana sesija (F133 FU) [CLARIFIED-AUTO] [COMPLETE] | 45 | F193 | AS-046, AS-049, AS-040 |
| F091 | Završna provjera objave [CLARIFIED] [COMPLETE] | 15 | F090, F007, F006 | AS-168, AS-169, AS-167 |
| F195 | Sigurno čišćenje test podataka + uži throttle purge (M9 scr. FU-1, FU-2) [CLARIFIED-AUTO] [COMPLETE] | 45 | F091 | AS-161, AS-165, AS-032 |
| F196 | AS-167 smoke strog, probe token, deploy-smoke (M9 scr. FU-3) [CLARIFIED-AUTO] [COMPLETE] | 45 | F195 | AS-167, AS-168 |
| F197 | Ojačan demo seed (M9 scr. FU-4) [CLARIFIED-AUTO] [COMPLETE] | 45 | F196 | AS-164 |
| F198 | Strožija LCP provjera (M9 scr. FU-5) [CLARIFIED-AUTO] [COMPLETE] | 45 | F197 | AS-119 |
| F199 | Auth i sesija rubni slučajevi (M9 scr. FU-6) [CLARIFIED-AUTO] [COMPLETE] | 45 | F198 | AS-030, AS-032, AS-036, AS-057, AS-060 |
| F200 | Gost i osoblje robusnost (M9 scr. FU-7) [CLARIFIED-AUTO] [COMPLETE] | 45 | F199 | AS-122, AS-111, AS-098, AS-182, AS-156 |
| F201 | Isijecanje slike kategorije, pouzdan LCP (F198 FU) [CLARIFIED-AUTO] [COMPLETE] | 45 | F198 | AS-119 |
| F202 | Sentry bez lozinki i ličnih podataka (M9 scr. 2, FU-A) [CLARIFIED-AUTO] [COMPLETE] | 45 | F200 | AS-167 |
| F203 | Brz prvi ekran za svaki uobičajen meni (M9 scr. 2, FU-B) [CLARIFIED-AUTO] [PARTIAL→F209] [COMPLETE] | 45 | F202 | AS-119 |
| F204 | Zaglavljen status ne smije blokirati gosta (M9 scr. 2, FU-C) [CLARIFIED-AUTO] [COMPLETE] | 45 | F203 | AS-111 |
| F205 | Ponovna pretplata kad se realtime kanal zatvori (M9 scr. 2, FU-D) [CLARIFIED-AUTO] [COMPLETE] | 45 | F204 | AS-122 |
| F206 | Prijava obrađenih infrastrukturnih grešaka u Sentry (M9 scr. 2, FU-E) [CLARIFIED-AUTO] [COMPLETE] | 45 | F205 | AS-167 |
| F207 | Ne brisati sliku na koju baza možda pokazuje (M9 scr. 2, FU-F) [CLARIFIED-AUTO] [COMPLETE] | 45 | F206 | AS-067, AS-156 |
| F208 | Sigurnost skripti i higijena testova (M9 scr. 2, FU-G) [CLARIFIED-AUTO] [COMPLETE] | 45 | F207 | AS-013, AS-041, AS-057, AS-062, AS-161, AS-185 |
| F209 | Zagrijavanje slika i mjerenje odgovora (F203 FU; poslije redizajna) [CLARIFIED-AUTO] [COMPLETE] | 45 | F203, redizajn | AS-119 |
| F222 | E2E nasumične lozinke i glasno čišćenje svuda (F208 FU) [CLARIFIED-AUTO] [COMPLETE] | 30 | F221 | AS-062, AS-161 |
| F224 | Bez poznatih lozinki u skriptama i kodova stolova u Sentry-ju (M9 scr. 3, FU-3) [CLARIFIED-AUTO] [COMPLETE] | 45 | F209 | AS-062, AS-161, AS-167 |
| F225 | Zaštita i testovi opasnih putanja baze (M9 scr. 3, FU-4) [CLARIFIED-AUTO] [COMPLETE] | 45 | F224 | AS-024, AS-057, AS-060, AS-141 |
| F226 | Prijava svih obrađenih kvarova u Sentry (M9 scr. 3, FU-1) [CLARIFIED-AUTO] [COMPLETE] | 45 | F225 | AS-167 |
| F227 | Testovi koji primijete gubitak ponašanja (M9 scr. 3, FU-2) [CLARIFIED-AUTO] [COMPLETE] | 45 | F226 | AS-067, AS-150, AS-153, AS-182, AS-185 |
| F228 | Rezerva brzine za oštre ekrane i detaljne slike (M9 scr. 3, FU-5) [CLARIFIED-AUTO] [PARTIAL→F230] [COMPLETE] | 45 | F227 | AS-119 |
| F229 | Sitni ostaci M9 (M9 scr. 3, FU-6) [CLARIFIED-AUTO] [COMPLETE] | 45 | F228 | AS-013, AS-035, AS-115, AS-122, AS-165 |
| F230 | Prvi gost na hladnom serveru (F228 FU; M9 scr. 4, FU-1) [CLARIFIED-AUTO] | 45 | F228 | AS-119 |
| F231 | Logo na svakoj kartici PDF-a i sve tri vrste slika (M9 scr. 4, FU-2) [CLARIFIED-AUTO] | 45 | F230 | AS-185, AS-067 |

## M10 — Redizajn (korisnik odobrio ekrane 2026-12-25)

Redosljed: F204–F208, F210–F221, F222, F209, pa M9 scrutiny (3. prolaz) + UX i M10 scrutiny + UX.

| ID | Feature | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F210 | Zajednički stil, font i SVG logo [CLARIFIED-AUTO] [COMPLETE] | 45 | F208 | AS-192, AS-021 |
| F211 | Početna stranica: novi izgled [CLARIFIED-AUTO] [COMPLETE] | 45 | F210 | AS-191, AS-193, AS-194, AS-001, AS-002, AS-003, AS-004, AS-006, AS-007, AS-008, AS-009, AS-010, AS-011, AS-012, AS-013, AS-014, AS-017, AS-018, AS-022, AS-189 |
| F212 | Početna stranica: animacije [CLARIFIED-AUTO] [COMPLETE] | 45 | F211 | AS-195, AS-196, AS-197, AS-005, AS-021, AS-022 |
| F213 | Baza: grupe Piće/Hrana i prva grupa [CLARIFIED-AUTO] [COMPLETE] | 45 | F210 | AS-198, AS-200, AS-199, AS-081 |
| F223 | Logo se iscrtava uvijek, brži koraci na početnoj [CLARIFIED-AUTO] [COMPLETE] | 30 | F213 | AS-209, AS-005, AS-197 |
| F214 | Vlasnik: grupa, prva grupa, prijedlozi kategorija [CLARIFIED-AUTO] [COMPLETE] | 45 | F213 | AS-198, AS-200, AS-206, AS-063, AS-066, AS-068 |
| F215 | Adresa menija sa nazivom lokala [CLARIFIED-AUTO] [COMPLETE] | 45 | F213 | AS-205, AS-085, AS-086, AS-087, AS-089, AS-092, AS-093, AS-094, AS-167 |
| F216 | Meni gosta: grupe i okrugle kategorije [CLARIFIED-AUTO] [COMPLETE] | 45 | F214, F215 | AS-199, AS-200, AS-201, AS-202, AS-203, AS-204, AS-098, AS-099, AS-101, AS-116, AS-117, AS-119 |
| F217 | Meni gosta: spisak, korpa, Moje, Konobar, Plati [CLARIFIED-AUTO] [COMPLETE] | 45 | F216 | AS-100, AS-102, AS-103, AS-104, AS-105, AS-106, AS-107, AS-108, AS-109, AS-110, AS-111, AS-112, AS-113, AS-114, AS-115, AS-118, AS-120, AS-079, AS-202, AS-203 |
| F218 | Panel osoblja: novi izgled [CLARIFIED-AUTO] [COMPLETE] | 45 | F210 | AS-207, AS-192, AS-122, AS-123, AS-124, AS-125, AS-126, AS-127, AS-128, AS-129, AS-190 |
| F219 | Panel vlasnika: novi izgled [CLARIFIED-AUTO] [COMPLETE] | 45 | F218, F214 | AS-207, AS-192, AS-186 |
| F220 | Superadmin, prijava i pomoćne stranice: novi izgled [CLARIFIED-AUTO] [COMPLETE] | 45 | F219 | AS-207, AS-192 |
| F221 | Demo lokal: hrana [CLARIFIED-AUTO] [COMPLETE] | 45 | F217, F214 | AS-208, AS-164, AS-199 |

## Pokrivenost

Tvrdnji pokriveno: 189/189 (100%) + redizajn AS-191…AS-208 (18/18); povučene AS-019, AS-020, AS-180, AS-196 (→ AS-209)
