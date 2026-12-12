# Plan — QR Order Easy

_Nacrt. Svaki dio (feature) se detaljno razjašnjava u fazi `/mission-tasks`. Detalji svakog dijela: `features/F<NNN>-<slug>.md`._

Ukupno: 9 faza (milestone), 91 dijelova, 170 tvrdnji.

## M1 — Temelj

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F001 | Kostur Next.js projekta | 30 | — | AS-169 |
| F002 | shadcn/ui i narandžasto-tamna tema | 30 | F001 | AS-020 |
| F003 | Vitest, pokrivenost i Playwright | 30 | F001 | AS-165 |
| F004 | Supabase klijenti i proxy za sesiju | 30 | F001 | AS-036 |
| F005 | Višejezičnost (next-intl) — srpski podrazumijevano | 30 | F001 | AS-162, AS-002 |
| F006 | Praćenje grešaka (Sentry) | 15 | F001 | AS-167 |
| F007 | Objava na Vercel sa GitHub-a | 15 | F001 | AS-168 |

## M2 — Baza i autentikacija

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F008 | Tabele lokala i korisničkih profila | 30 | F004 | AS-062 |
| F009 | Tabele kategorija i proizvoda | 30 | F008 | AS-058 |
| F010 | Tabele stolova, porudžbina i poziva | 45 | F009 | AS-057, AS-059 |
| F011 | RLS pravila za sve tabele | 45 | F010 | AS-057, AS-058, AS-059, AS-062, AS-081 |
| F012 | Automatski testovi izolacije podataka | 45 | F011 | AS-057, AS-058, AS-059, AS-060, AS-061, AS-062, AS-081 |
| F013 | Registracija vlasnika | 45 | F011, F002, F005 | AS-024, AS-025, AS-026, AS-027, AS-028 |
| F014 | Ekran „Čeka se odobrenje“ | 15 | F013 | AS-029, AS-045 |
| F015 | Prijava korisničkim imenom ili emailom | 45 | F013 | AS-030, AS-031, AS-032 |
| F016 | Preusmjeravanje po ulozi i zaštita stranica | 30 | F015 | AS-034, AS-035, AS-036, AS-037, AS-038 |
| F017 | Blokada za isključene lokale | 15 | F016 | AS-039 |
| F018 | Promjena sopstvene lozinke | 15 | F016 | AS-161 |
| F019 | Izbor jezika panela (srpski/engleski) | 15 | F016, F005 | AS-162, AS-163 |

## M3 — Superadmin panel

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F020 | Nalog superadmina | 15 | F016 | AS-037 |
| F021 | Kartice svih lokala i pretraga | 30 | F020 | AS-041, AS-042, AS-056 |
| F022 | Odobravanje i odbijanje lokala | 30 | F021 | AS-043, AS-044, AS-045 |
| F023 | Isključivanje, uključivanje i „Aktivan (plaćen)“ | 30 | F022 | AS-046, AS-048, AS-049 |
| F024 | Superadmin kreira lokal sa vlasnikom | 30 | F022 | AS-050 |
| F025 | Superadmin postavlja novu lozinku vlasniku | 15 | F021 | AS-040 |
| F026 | Lista proba koje ističu za 7 dana | 15 | F021 | AS-053 |

## M4 — Meni, stolovi i QR (vlasnik)

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F027 | Okvir panela vlasnika i navigacija | 30 | F016, F002 | AS-038 |
| F028 | Kategorije: dodaj, izmijeni, obriši | 30 | F027, F009 | AS-063, AS-064, AS-065 |
| F029 | Redosljed kategorija | 15 | F028 | AS-066 |
| F030 | Upload slike kategorije | 30 | F028 | AS-067, AS-069 |
| F031 | Ugrađena galerija slika kategorija | 45 | F028 | AS-068, AS-170 |
| F032 | Proizvodi: dodaj, izmijeni, obriši | 45 | F028 | AS-070, AS-071, AS-073, AS-076 |
| F033 | Promjena cijene i sakrivanje proizvoda | 30 | F032 | AS-072, AS-074, AS-075 |
| F034 | Stolovi: dodaj jedan ili više, preimenuj, obriši | 30 | F027, F010 | AS-082, AS-083, AS-084, AS-095 |
| F035 | Stabilan token i QR adresa stola | 30 | F034 | AS-085, AS-086, AS-096 |
| F036 | Preuzimanje QR koda kao PNG | 15 | F035 | AS-088, AS-089 |
| F037 | PDF svih QR kodova za štampu | 45 | F035 | AS-090, AS-091 |
| F038 | Deaktivacija i aktivacija QR koda | 15 | F035 | AS-092, AS-093 |
| F039 | Superadmin uređuje meni bilo kog lokala | 30 | F032, F021 | AS-054 |

## M5 — Meni za gosta i slanje porudžbina

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F040 | Otvaranje menija preko QR tokena | 30 | F035, F038 | AS-087, AS-094, AS-097, AS-047, AS-092, AS-116, AS-117 |
| F041 | Logo i boja lokala na meniju | 15 | F040 | AS-098 |
| F042 | Kartice kategorija sa slikom | 30 | F040 | AS-099, AS-101 |
| F043 | Lista proizvoda kategorije | 30 | F042 | AS-100, AS-079, AS-076 |
| F044 | Korpa: dodaj, količina, ukloni, čuvanje | 30 | F043 | AS-102, AS-103, AS-104, AS-107 |
| F045 | Napomene na stavkama i pregled korpe | 30 | F044 | AS-105, AS-106 |
| F046 | Slanje porudžbine (serverska provjera) | 45 | F045, F011 | AS-108, AS-109, AS-118, AS-120, AS-121, AS-077, AS-078 |
| F047 | Dodatne porudžbine i „moje porudžbine“ | 30 | F046 | AS-110, AS-113, AS-060 |
| F048 | Status porudžbine uživo za gosta | 30 | F047 | AS-111, AS-112 |
| F049 | Pozovi konobara i „Želim da platim“ | 30 | F040, F010 | AS-114, AS-115 |
| F050 | Pravila promjene statusa na serveru | 30 | F010 | AS-131, AS-061, AS-130 |

## M6 — Panel osoblja uživo

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F051 | Okvir panela osoblja | 30 | F016, F002 | AS-140, AS-038 |
| F052 | Aktivne porudžbine uživo | 45 | F051, F046 | AS-122, AS-123 |
| F053 | „Prije X minuta“ na porudžbinama | 15 | F052 | AS-124 |
| F054 | Zvučni signal za novu porudžbinu | 30 | F052 | AS-125, AS-128 |
| F055 | Podešavanje zvuka i jačine | 15 | F054 | AS-126, AS-127 |
| F056 | Prihvatanje i odbijanje porudžbine | 30 | F052, F050 | AS-129, AS-130 |
| F057 | Pomjeranje statusa i usklađivanje panela | 30 | F056 | AS-131, AS-132 |
| F058 | Pozivi konobara i plaćanje u listi | 30 | F052, F049 | AS-133, AS-134 |
| F059 | Pregled stolova i automatsko oslobađanje | 30 | F052, F058 | AS-135, AS-136 |
| F060 | Istorija posluženih porudžbina | 15 | F057 | AS-137 |
| F061 | „Trenutno nema“ za zaposlene | 30 | F051, F032 | AS-079, AS-080, AS-081 |
| F062 | Vlasnik vidi porudžbine i ko je radio | 30 | F057, F027, F059, F060, F061 | AS-138, AS-139 |

## M7 — Zaposleni, statistika, podešavanja i čuvanje podataka

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F063 | Vlasnik dodaje zaposlenog | 30 | F027, F015 | AS-143, AS-144, AS-033 |
| F064 | Lista zaposlenih, nova lozinka, uklanjanje | 30 | F063 | AS-145, AS-146, AS-147, AS-148 |
| F065 | Naziv, logo i boja lokala | 30 | F027, F030 | AS-155, AS-156, AS-157 |
| F066 | Preostali dani probe i upozorenje | 15 | F027, F022 | AS-158, AS-159, AS-160 |
| F067 | Dnevna statistika koja ostaje zauvijek | 45 | F050 | AS-142, AS-153 |
| F068 | Automatsko brisanje porudžbina starijih od 7 dana | 15 | F067 | AS-141 |
| F069 | Statistika vlasnika | 45 | F067, F027 | AS-149, AS-150, AS-152, AS-153 |
| F070 | Prosječno vrijeme do posluženja | 30 | F067 | AS-151, AS-152 |
| F071 | Početna strana vlasnika (sažetak) | 30 | F069, F070, F066 | AS-154 |
| F072 | Superadmin: statistika lokala | 30 | F070, F069, F021 | AS-051 |
| F073 | Superadmin: zbirna statistika | 15 | F072 | AS-052 |

## M8 — Landing stranica

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F074 | Landing: raspored, navigacija, jezik | 30 | F005, F002 | AS-001, AS-002, AS-003, AS-004, AS-023, AS-020 |
| F075 | Sopstvene SVG ikonice | 30 | F074 | AS-021 |
| F076 | Animacija „Kako funkcioniše“ | 45 | F075 | AS-005 |
| F077 | Sekcija „Šta dobijate“ | 30 | F075 | AS-006 |
| F078 | Napomena: ne izdaje račune, ne zamjenjuje kasu | 15 | F074 | AS-007 |
| F079 | Cijena, proba i način plaćanja | 30 | F074 | AS-010, AS-011, AS-012 |
| F080 | Česta pitanja | 30 | F074 | AS-008, AS-009 |
| F081 | Kontakt forma i čuvanje poruka | 30 | F074, F011 | AS-013, AS-014, AS-016 |
| F082 | Slanje kontakt poruke na email (Resend) | 15 | F081 | AS-015 |
| F083 | Instagram, WhatsApp i Viber dugmad | 15 | F074 | AS-017, AS-018, AS-019 |
| F084 | Superadmin: kontakt poruke | 15 | F081, F020 | AS-055 |
| F085 | Landing na mobilnom i završno poliranje | 30 | F076, F077, F079, F080, F083, F078, F081 | AS-022, AS-020 |

## M9 — Završno: demo, testovi, brzina, objava

| ID | Dio | Min | Zavisi od | Tvrdnje |
|---|---|---|---|---|
| F086 | Demo lokal za isprobavanje | 30 | F031, F063, F034 | AS-164 |
| F087 | E2E: gost → osoblje → posluženo | 45 | F062, F048 | AS-166 |
| F088 | E2E: registracija, odobrenje, isključivanje | 45 | F023, F013 | AS-043, AS-047, AS-092 |
| F089 | Brzina menija za gosta | 30 | F045 | AS-119 |
| F090 | Dopuna testova do 90% pokrivenosti | 45 | F087 | AS-165 |
| F091 | Završna provjera objave | 15 | F090, F007, F006 | AS-168, AS-169, AS-167 |

## Pokrivenost

Tvrdnji pokriveno: 170/170 (100%)
