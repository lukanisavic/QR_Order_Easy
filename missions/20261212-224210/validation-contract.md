# Ugovor o validaciji — QR Order Easy

_Napisano: 2026-12-12. Izvori: description.md, discovery/round-1.md, discovery/round-2.md. Gdje se runda 2 sudara sa rundom 1 ili opisom, važi runda 2._

Svaka tvrdnja je jedno provjerljivo ponašanje. Nakon `APPROVED` tvrdnje se ne mijenjaju i ne brišu — nove dobijaju nove brojeve.

Pojmovi: **superadmin** = vlasnik platforme; **vlasnik** = admin lokala; **zaposleni** = osoblje lokala; **gost** = posjetilac bez naloga.
Statusi porudžbine: Na čekanju → Primljeno → U pripremi → Spremno → Posluženo; ili Odbijeno.

## A. Landing stranica

AS-001: Početna stranica `/` prikazuje naziv „QR Order Easy“ i dugme za registraciju u prvom ekranu.
AS-002: Landing stranica se podrazumijevano prikazuje na srpskom jeziku.
AS-003: Klik na dugme za jezik prebacuje sav tekst landing stranice na engleski.
AS-004: Izabrani jezik landing stranice ostaje isti nakon ponovnog učitavanja stranice.
AS-005: Sekcija „Kako funkcioniše“ animirano prikazuje korake: skeniraj QR → izaberi → poruči → osoblje dobija porudžbinu.
AS-006: Sekcija „Šta dobijate“ nabraja: digitalni meni, QR kodove po stolu, porudžbine uživo, statistiku i naloge za zaposlene.
AS-007: Landing stranica jasno navodi da aplikacija ne izdaje račune i ne zamjenjuje kasu, već samo ubrzava naručivanje.
AS-008: Česta pitanja (FAQ) sadrže pitanje o računima i kasi sa odgovorom da lokal i dalje izdaje račun kao i do sada.
AS-009: Pitanje u FAQ sekciji se otvara klikom i zatvara ponovnim klikom.
AS-010: Sekcija cijena prikazuje jedan plan sa mjesečnom cijenom u eurima.
AS-011: Sekcija cijena navodi 30 dana besplatne probe.
AS-012: Landing navodi da se pretplata ne plaća u aplikaciji, već dogovorom preko telefona, emaila ili Instagrama.
AS-013: Popunjena kontakt forma se šalje i korisniku se prikazuje poruka potvrde.
AS-014: Kontakt forma sa praznim obaveznim poljem se ne šalje i prikazuje poruku greške uz to polje.
AS-015: Poslata kontakt poruka stiže na email adresu platforme.
AS-016: Poslata kontakt poruka se čuva u bazi i vidljiva je superadminu čak i kada slanje emaila ne uspije.
AS-017: Instagram dugme otvara Instagram profil platforme.
AS-018: WhatsApp dugme otvara WhatsApp razgovor sa brojem platforme.
AS-019: Viber dugme otvara Viber razgovor sa brojem platforme.
AS-020: Landing stranica koristi tamnu temu sa narandžastom kao glavnom bojom.
AS-021: Ikonice na landing stranici su sopstveno nacrtane SVG ikonice, ne iz gotove biblioteke ikonica.
AS-022: Landing stranica na ekranu širine 375 px nema horizontalno skrolovanje.
AS-023: Navigacija landing stranice sadrži linkove „Prijava“ i „Registracija“.

## B. Registracija i prijava

AS-024: Forma za registraciju traži korisničko ime, email, lozinku i naziv lokala, i ništa više.
AS-025: Registracija sa korisničkim imenom koje već postoji na platformi se odbija sa porukom.
AS-026: Registracija sa emailom koji već postoji se odbija sa porukom.
AS-027: Registracija sa lozinkom kraćom od 8 znakova se odbija sa porukom.
AS-028: Nakon registracije nalog ne traži potvrdu emaila.
AS-029: Novoregistrovani vlasnik nakon prijave vidi ekran „Čeka se odobrenje“ i nema pristup panelu lokala.
AS-030: Korisnik se može prijaviti korisničkim imenom i lozinkom.
AS-031: Vlasnik i superadmin se mogu prijaviti emailom i lozinkom.
AS-032: Prijava sa pogrešnim podacima prikazuje istu opštu poruku greške bez obzira da li korisnik postoji.
AS-033: Zaposleni se prijavljuje korisničkim imenom i lozinkom koje je kreirao vlasnik.
AS-034: Nakon prijave superadmin dolazi na superadmin panel, vlasnik na panel lokala, a zaposleni na panel osoblja.
AS-035: Nakon odjave, otvaranje zaštićene stranice preusmjerava na prijavu.
AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.
AS-037: Vlasnik i zaposleni ne mogu otvoriti stranice superadmin panela.
AS-038: Zaposleni ne može otvoriti stranice vlasnika za proizvode, kategorije, stolove i QR, zaposlene, statistiku i podešavanja.
AS-039: Vlasnik ili zaposleni isključenog lokala nakon prijave vidi poruku da je pristup isključen i ne može koristiti panel.
AS-040: Superadmin može postaviti novu lozinku vlasniku lokala.

## C. Superadmin panel

AS-041: Superadmin vidi sve lokale kao kartice sa nazivom, statusom i datumom isteka probe.
AS-042: Lokali koji čekaju odobrenje su izdvojeni i vidno označeni.
AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
AS-044: Odobrenjem lokala počinje probni period od 30 dana od dana odobrenja.
AS-045: Superadmin može odbiti zahtjev na čekanju; odbijeni vlasnik se ne može prijaviti u panel.
AS-046: Superadmin može isključiti lokal sa plana, a svi podaci lokala ostaju sačuvani.
AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
AS-048: Nakon što superadmin ponovo uključi lokal, meni, stolovi i postojeći štampani QR kodovi rade kao prije.
AS-049: Superadmin može označiti lokal kao „Aktivan (plaćen)“, što se prikazuje na kartici lokala.
AS-050: Superadmin može kreirati novi lokal sa nalogom vlasnika (korisničko ime, email, lozinka) koji je odmah odobren.
AS-051: Superadmin u detalju lokala vidi njegov broj porudžbina, najprodavanije proizvode i prosječno vrijeme do posluženja.
AS-052: Superadmin vidi zbirnu statistiku: broj lokala po statusu i ukupan broj porudžbina na platformi.
AS-053: Superadmin vidi listu lokala čija proba ističe u narednih 7 dana.
AS-054: Superadmin može iz svog panela dodavati, mijenjati i brisati kategorije i proizvode bilo kog lokala.
AS-055: Superadmin vidi listu primljenih kontakt poruka.
AS-056: Superadmin može pretražiti lokale po nazivu.

## D. Izolacija podataka između lokala

AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.
AS-061: Gost ne može direktno promijeniti status porudžbine.
AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.

## E. Meni — kategorije i proizvodi (vlasnik)

AS-063: Vlasnik može kreirati kategoriju sa nazivom.
AS-064: Vlasnik može promijeniti naziv kategorije.
AS-065: Vlasnik može obrisati kategoriju; ako kategorija ima proizvode, traži se potvrda prije brisanja.
AS-066: Vlasnik može promijeniti redosljed kategorija i gost vidi kategorije u tom redosljedu.
AS-067: Vlasnik može postaviti sliku kategorije uploadom JPG, PNG ili WebP datoteke do 5 MB.
AS-068: Vlasnik može izabrati sliku kategorije iz ugrađene galerije slika.
AS-069: Upload slike veće od 5 MB ili nepodržanog formata se odbija sa porukom.
AS-070: Vlasnik može dodati proizvod sa nazivom, opcionim opisom, cijenom i kategorijom.
AS-071: Cijena proizvoda mora biti pozitivan broj sa najviše dvije decimale; drugačiji unos se odbija.
AS-072: Kada vlasnik promijeni cijenu, gost vidi novu cijenu pri sljedećem otvaranju menija.
AS-073: Vlasnik može trajno obrisati proizvod.
AS-074: Vlasnik može privremeno sakriti proizvod i sakriveni proizvod se ne prikazuje gostu.
AS-075: Vlasnik može vratiti sakriveni proizvod i on se ponovo prikazuje gostu.
AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.
AS-077: Promjena cijene proizvoda ne mijenja cijenu na već poslatim porudžbinama.
AS-078: Brisanje proizvoda ne mijenja stavke već poslatih porudžbina (naziv i cijena ostaju).

## F. Dostupnost proizvoda (zaposleni)

AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
AS-080: Zaposleni može vratiti proizvod u dostupne.
AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## G. Stolovi i QR kodovi

AS-082: Vlasnik može dodati jedan sto, koji dobija podrazumijevani naziv „Sto N“ sa sljedećim slobodnim brojem.
AS-083: Vlasnik može odjednom dodati više stolova unosom broja stolova.
AS-084: Vlasnik može promijeniti naziv stola.
AS-085: Svaki sto ima jedinstven QR kod koji sadrži stabilan token.
AS-086: Promjena naziva stola, cijena ili menija ne mijenja adresu u QR kodu.
AS-087: Otvaranje adrese iz QR koda prikazuje meni tog lokala i naziv prepoznatog stola.
AS-088: Vlasnik može preuzeti QR kod jednog stola kao PNG sliku.
AS-089: Preuzeti PNG sadrži QR kod koji se dekodira u ispravnu adresu tog stola.
AS-090: Vlasnik može preuzeti PDF sa QR kodovima svih aktivnih stolova; svaka kartica ima naziv stola, tekst „Skeniraj i poruči“ i QR kod.
AS-091: Vlasnik može izmijeniti tekst kartice (podrazumijevano „Skeniraj i poruči“) prije preuzimanja PDF-a.
AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.
AS-093: Vlasnik može ponovo aktivirati QR kod i isti štampani kod ponovo radi.
AS-094: Adresa sa nepostojećim tokenom prikazuje stranicu „QR kod nije pronađen“.
AS-095: Vlasnik može obrisati sto.
AS-096: QR kodovi se generišu unutar aplikacije, bez poziva spoljnog QR servisa.

## H. Meni za gosta

AS-097: Gost otvara meni u browseru bez instalacije aplikacije i bez naloga.
AS-098: Meni gosta prikazuje logo i glavnu boju lokala.
AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.
AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
AS-102: Gost može dodati proizvod u korpu i brojač korpe se odmah ažurira.
AS-103: Gost može promijeniti količinu stavke u korpi.
AS-104: Gost može ukloniti stavku iz korpe.
AS-105: Gost može dodati napomenu na stavku (npr. „bez salate“) dužine do 200 znakova.
AS-106: Korpa prikazuje stavke, količine, napomene i ukupnu cijenu.
AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.
AS-108: Gost ne može poslati praznu korpu.
AS-109: Nakon slanja porudžbine gost vidi potvrdu, a korpa se prazni.
AS-110: Nakon slanja gost može dodati nove proizvode i poslati dodatnu porudžbinu za isti sto.
AS-111: Gost vidi status svake svoje porudžbine kako se mijenja, bez osvježavanja stranice.
AS-112: Kada osoblje odbije porudžbinu, gost vidi status „Odbijeno“ i razlog odbijanja.
AS-113: Gost vidi samo porudžbine poslate sa svog uređaja, ne porudžbine drugih gostiju.
AS-114: Gost ima dugme „Pozovi konobara“ koje šalje zahtjev osoblju.
AS-115: Gost ima opciju „Želim da platim“ sa izborom kartica ili keš, koja šalje zahtjev osoblju.
AS-116: Sav tekst interfejsa menija za gosta (npr. „Korpa“, „Poruči“) je na srpskom.
AS-117: Meni za gosta nema prekidač jezika.
AS-118: Meni ne nudi plaćanje u aplikaciji.
AS-119: Meni se na simuliranoj mobilnoj 4G vezi učitava za manje od 3 sekunde (Largest Contentful Paint < 3 s).
AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.
AS-121: Cijene u porudžbini računa server iz baze; izmijenjena cijena poslata sa uređaja gosta se ne prihvata.

## I. Porudžbine — panel osoblja i vlasnika

AS-122: Nova porudžbina se pojavljuje u panelu osoblja u roku od 2 sekunde, bez osvježavanja stranice.
AS-123: Porudžbina u panelu prikazuje naziv stola, stavke, količine, napomene i ukupnu cijenu.
AS-124: Svaka porudžbina prikazuje prije koliko minuta je stigla i taj broj se ažurira bez osvježavanja.
AS-125: Dolazak nove porudžbine pušta zvučni signal.
AS-126: Zaposleni može uključiti i isključiti zvuk obavještenja.
AS-127: Zaposleni može podesiti jačinu zvuka i podešavanje ostaje zapamćeno na tom uređaju.
AS-128: Panel ima dugme za aktiviranje zvuka i jasno pokazuje kada zvuk nije aktivan.
AS-129: Zaposleni može prihvatiti porudžbinu (status Primljeno) i bilježi se koji zaposleni je prihvatio.
AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.
AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
AS-132: Promjena statusa koju napravi jedan zaposleni vidi se u ostalim otvorenim panelima tog lokala u roku od 2 sekunde.
AS-133: Poziv konobara i zahtjev za plaćanje (kartica/keš) pojavljuju se u listi porudžbina sa nazivom stola, posebno označeni i sa zvučnim signalom.
AS-134: Zaposleni može označiti poziv konobara ili zahtjev za plaćanje kao riješen.
AS-135: Panel osoblja ima pregled svih stolova sa oznakom koji stolovi imaju aktivne porudžbine ili pozive.
AS-136: Sto se automatski prikazuje kao slobodan kada su sve njegove porudžbine poslužene ili odbijene i nema otvorenih poziva.
AS-137: Zaposleni vidi listu posluženih porudžbina iz posljednjih 7 dana.
AS-138: Vlasnik ima pristup svemu što ima zaposleni: aktivnim porudžbinama, istoriji, pregledu stolova i dostupnosti proizvoda.
AS-139: Vlasnik vidi koji zaposleni je prihvatio, a koji poslužio porudžbinu.
AS-140: Panel osoblja je upotrebljiv na telefonu, tabletu i računaru.
AS-141: Detalji porudžbina starijih od 7 dana se automatski brišu.
AS-142: Statistika ostaje dostupna i nakon brisanja detalja starih porudžbina.

## J. Upravljanje zaposlenima

AS-143: Vlasnik može dodati zaposlenog unosom samo korisničkog imena i lozinke, bez emaila.
AS-144: Korisničko ime zaposlenog mora biti jedinstveno na cijeloj platformi; zauzeto ime se odbija sa porukom.
AS-145: Vlasnik vidi listu svojih zaposlenih.
AS-146: Vlasnik može postaviti novu lozinku zaposlenom.
AS-147: Vlasnik može ukloniti zaposlenog; uklonjeni zaposleni se više ne može prijaviti i gubi pristup panelu.
AS-148: Vlasnik ne vidi zaposlene drugih lokala.

## K. Statistika

AS-149: Vlasnik vidi broj porudžbina za danas, ovu sedmicu i ovaj mjesec.
AS-150: Vlasnik vidi 10 najprodavanijih proizvoda po količini za izabrani period.
AS-151: Vlasnik vidi prosječno vrijeme od slanja porudžbine do statusa Posluženo.
AS-152: Odbijene porudžbine se ne računaju u prosječno vrijeme posluženja ni u najprodavanije proizvode.
AS-153: Statistika se može pregledati sedmično i mjesečno, uključujući periode starije od 7 dana.
AS-154: Početna strana panela vlasnika prikazuje sažetak: današnje porudžbine, trenutno aktivne porudžbine i prosječno vrijeme posluženja.

## L. Podešavanja lokala i proba

AS-155: Vlasnik može promijeniti naziv lokala.
AS-156: Vlasnik može postaviti logo lokala.
AS-157: Vlasnik može izabrati glavnu boju menija i meni gosta koristi tu boju.
AS-158: Vlasnik u panelu vidi broj preostalih dana probe.
AS-159: Od 7 dana prije isteka probe vlasnik u panelu vidi upozorenje da proba ističe.
AS-160: Istek probe ne isključuje lokal automatski; lokal radi dok ga superadmin ne isključi.
AS-161: Vlasnik može promijeniti svoju lozinku.

## M. Jezik panela

AS-162: Paneli superadmina, vlasnika i osoblja su podrazumijevano na srpskom.
AS-163: Korisnik može prebaciti panel na engleski i izbor ostaje zapamćen.

## N. Demo, kvalitet i objava

AS-164: Postoji demo lokal sa kategorijama sa slikama, proizvodima, stolovima, nalogom vlasnika i nalogom zaposlenog za isprobavanje.
AS-165: Automatski testovi pokrivaju najmanje 90% linija koda (izvještaj o pokrivenosti).
AS-166: Automatski test kroz browser prolazi cijeli tok: gost poruči → zaposleni prihvati → status ide do Posluženo → gost vidi Posluženo.
AS-167: Greške na serveru i u browseru se bilježe u Sentry.
AS-168: Aplikacija je objavljena na Vercel adresi i automatski se ponovo objavljuje nakon izmjene na glavnoj grani.
AS-169: Build, lint i provjera tipova prolaze bez grešaka.
AS-170: Slike u ugrađenoj galeriji kategorija su slobodne za komercijalnu upotrebu, a izvor svake slike je zapisan.

## O. Dodato nakon odobrenja — funkcionalne odluke korisnika (2026-12-13)

_Izvor: clarifications/FUNKCIONALNE-ODLUKE.md. Postojeće tvrdnje nisu mijenjane._

AS-171: Gost vidi porudžbine sa svog uređaja iz posljednja 4 sata; starije porudžbine mu se ne prikazuju.
AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.
AS-174: Gost može uz porudžbinu dodati jednu opštu napomenu za cijelu porudžbinu, dužine do 200 znakova.
AS-175: Opšta napomena porudžbine se prikazuje osoblju uz tu porudžbinu.
AS-176: Gost ne može postaviti količinu jedne stavke veću od 20.
AS-177: Svaka porudžbina dobija redni broj koji svaki dan kreće od 1, posebno za svaki lokal.
AS-178: Gost i osoblje vide redni broj porudžbine u obliku „#12“.
AS-179: Poziv konobara i zahtjev za plaćanje puštaju drugačiji zvuk od zvuka nove porudžbine.
AS-180: Zahtjev za plaćanje u panelu osoblja prikazuje ukupan iznos posluženih porudžbina tog stola od trenutka kada je sto posljednji put postao slobodan.
AS-181: Potvrda brisanja kategorije navodi broj proizvoda koji će biti obrisani, a nakon potvrde brišu se i ti proizvodi.
AS-182: Sto koji ima neposluženu i neodbijenu porudžbinu ne može biti obrisan; vlasnik vidi poruku zašto.
AS-183: Vlasnik odjednom može dodati najviše 50 stolova; veći broj se odbija sa porukom.
AS-184: PDF za štampu ima 4 QR kartice po A4 strani.
AS-185: Kada lokal ima postavljen logo, svaka kartica u PDF-u prikazuje logo lokala.
AS-186: Vlasnik za najprodavanije proizvode bira period: danas, posljednjih 7 dana, ovaj mjesec ili prošli mjesec.
AS-187: Kada superadmin označi lokal kao „Aktivan (plaćen)“, upisuje datum „plaćeno do“ koji se prikazuje na kartici lokala.
AS-188: Lokal čiji datum „plaćeno do“ ističe u narednih 7 dana pojavljuje se u superadmin listi lokala koji ističu.
AS-189: Kontakt forma ima polja: ime, naziv lokala, telefon ili email, i poruka.

## Dopuna nakon odobrenja (2026-12-21, odluka korisnika)
_AS-180 je povučen odlukom korisnika i ne provjerava se; zamjenjuje ga AS-190. Tekst AS-180 ostaje nepromijenjen radi istorije._
AS-190: Zahtjev za plaćanje (kartica ili gotovina) stiže u panel osoblja sa nazivom stola i načinom plaćanja, bez ikakvog iznosa računa.

## Dopuna: redizajn (2026-12-25, korisnik odobrio ekrane)
_AS-019 (Viber) i AS-020 (tamna tema) su povučeni odlukom korisnika i ne provjeravaju se; AS-020 zamjenjuje AS-191, a kontakt AS-194. Tekstovi ostaju nepromijenjeni radi istorije._
AS-191: Landing stranica ima svijetlosivu pozadinu prvog ekrana, tamnoplave sekcije za animaciju lokala i cijenu, i narandžastu kao glavnu boju.
AS-192: Logo „QR Order Easy“ (QR, poklopac, uglovi, naziv) prikazuje se kao SVG na landing stranici i u svim panelima.
AS-193: Zaglavlje landing stranice ostaje vidljivo pri skrolovanju i sadrži Kako radi, Šta dobijate, Cijena, Pitanja, Kontakt, Prijava, Registracija i jedno dugme jezika (EN na srpskom, SR na engleskom); na telefonu se stavke otvaraju dugmetom menija.
AS-194: Kontakt na landing stranici ima tačno četiri ikonice: mejl, poziv, Instagram i WhatsApp, svaku sa ispravnim linkom i pristupačnim nazivom; Viber ne postoji.
AS-195: Animacija lokala na landing stranici prelazi iz stanja u kom stolovi mašu konobaru u stanje u kom su svi stolovi poručili, a posjetilac stanje može izabrati i dugmadima.
AS-196: Animacija učitavanja logoa prikazuje se samo pri prvoj posjeti landing stranici, traje najviše 2 sekunde i ne prikazuje se na meniju gosta.
AS-197: Kada je u sistemu uključeno smanjeno kretanje, animacije landing stranice se ne pokreću, a sav sadržaj ostaje vidljiv.
AS-198: Vlasnik svakoj kategoriji određuje grupu Piće ili Hrana.
AS-199: Kada lokal ima vidljive kategorije u obje grupe, meni gosta ima dugmad Piće i Hrana koja mijenjaju kategorije na istoj stranici; kada postoji samo jedna grupa, dugmad se ne prikazuju.
AS-200: Meni gosta se otvara na grupi Piće, osim ako je vlasnik u podešavanjima izabrao da prva bude Hrana.
AS-201: Kategorije u meniju gosta su okrugle slike, tri u redu, sa natpisom u boji lokala; kategorija bez slike prikazuje ikonicu.
AS-202: Povratak iz kategorije vraća gosta na istu grupu i isti položaj na stranici.
AS-203: Traka na dnu menija gosta ima stavke Meni, Moje, Konobar, Plati i Korpa, a Korpa prikazuje broj stavki.
AS-204: Lokal mijenja samo glavnu boju i logo menija; tekst na elementima u boji lokala ima kontrast najmanje 4,5:1 za svaku izabranu boju, a bez izabrane boje koristi se narandžasta.
AS-205: Novi QR kodovi vode na adresu /<naziv-lokala>/<kod-stola>, a prethodno štampani kodovi sa adresom /m/<kod> i dalje otvaraju meni istog stola.
AS-206: Vlasniku se pri dodavanju kategorije nude gotovi prijedlozi za Piće i Hranu, a izabrani prijedlog popunjava naziv, grupu i sliku ako postoji u galeriji.
AS-207: Paneli osoblja, vlasnika i superadmina imaju svijetli izgled sa tamnoplavom navigacijom i narandžastim naglaskom; panel osoblja na telefonu ima navigaciju na dnu.
AS-208: Demo lokal ima najmanje jednu kategoriju hrane sa proizvodima.

## Dopuna: animacija učitavanja (2026-12-25, odluka korisnika)
_AS-196 je povučen odlukom korisnika („nek logo se iscrtava uvijek“) i ne provjerava se; zamjenjuje ga AS-209. Tekst ostaje nepromijenjen radi istorije._
AS-209: Animacija učitavanja logoa prikazuje se pri svakom otvaranju landing stranice, traje najviše 2 sekunde, može se preskočiti dodirom ili tipkom i ne prikazuje se na meniju gosta ni u panelima.
