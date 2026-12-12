# Description

_Captured: 2026-12-12T21:42:10Z_

da napravimo aplikaciju
neka bude naziv QR Order Easy

ideja mi je pala tako sto sam radio sezone na moru i vidio sam da bi lakse islo ako bi gost mogao da skenira qr kod, da mu se otvori meni, on da odabere koje proizvode hoce i da poruci bez da dolazi konobar, da to automatski stigne konobaru/sanku i oni automatski mogu to da prave i da se iznosi brze i sve da ide brzo

znaci ocemo da dobijemo na brzini rada restorana, kafica....da napravimo web platformu koja moze da se koristi za vise restorana, kafica i drugih lokala.

da gost moze odmah da pogleda meni skeniranjem qr koda, da odabere sta hoce i da posalje svoju porudzbinu. ali moze da doda i napomenu, ako hoce recimo sa dresingom, bez, topao ili hladan nes i slicne stvari, ako ima nesto u napomenu da stavi. recimo oce neki sendvic bez neke salate i slicno. sve to pomaze, da konobar ne mora da vrti 10 puta tamo vamo, kad je prevelika guzva, nego odmah moze da vidi porudzbinu od gosta i da iznosi

 svaki lokal ima svoj meni, stolove, qr kodove, narudzbine i kontrolnu tablu. gost ne mora da instalira aplikaciju ni da pravi nalog, samo skenira qr kod i porucuje preko browsera.
to bi nesto izgledalo ovako 
gost skenira QR kod na stolu.
Otvori mu se meni lokala i aplikacija prepozna sto, recimo sto broj 3
Gost bira proizvode, dodaje ih u korpu i šalje narudžbinu.
Narudžbina se prikaže osoblju sa brojem stola, stavkama, količinama i napomenama.
Osoblje mijenja status, npr. Primljeno → U pripremi → Spremno → Posluženo.
Gost može ponovo otvoriti meni i poslati dodatnu narudžbinu.

nas licni cilj jeste da sto vise lokala/restorana koristi nasu platformu, uz mjesecnu pretplatu za x eura i stvorimo neki pasivan prihod od toga
necemo primati novac za sad preko stripea ili neceg, pravimo za crnu goru trenutno, pa cemo kasnije prosirivati, pa cemo naci neki najbolji nacin za isplatu
znaci da se ne moze placati u aplikaciji, samo da stoji kao info cijena, pa da ide kontakt na broj telefona, mail ili instagram
koristicemo next.js + supabase
Treba  napisati (i na landing stranici i u pitanjima) da aplikacija ne izdaje račune i ne zamjenjuje kasu. Ona samo ubrzava naručivanje, a lokal i dalje izdaje račun kao i do sada.
 pored broja porudžbina i najprodavanijih proizvoda, mjerimo i prosječno vrijeme od porudžbine do posluženja

korisnici i role:
superadmin(ja) - ja imam kontrolni panel dje mogu da pratim sve statistike za sve profile, da ima kao dio dje su svi registrovani lokali, kao neki blokovi i kad udjemo, mi tu vidimo njihovu statistiku i ono sve sto nam je vazno, upravljam svim lokalima. lako mogu da ih iskljucim sa plana i dodam.
u pocetku ja pravim meni lokalima sto stavljamo na listu, a onda oni mogu kasnije isto da mijenju dodaju brisu
mogu da potvrdim kada dodajeemo neki novi lokal/restoran da im odobrim pristup, isto tako mogu da uklonim sa plana nekog ako nije platio
svi koriste istu aplikaciju i bazu, ali svaki lokal vidi i mijenja samo svoje podatke
lokal mora da potvrdi email, pa da dobije odobrenje od superadmina

admin_lokala:
svaki vlasnik ima svoj nalog i panel, i on ima admin i zaposlene
admin vidi podatke samo za svoj lokal, statistiku i sve oko svog lokala
on moze da doda svoje zaposlene i oni imaju ogranicen pristup, dodaje ih tako sto ima opciju da doda zaposlenog i registruje ga tako sto ukuca samo username i pw za zaposlenog i to su kredencijali sa kojima se zaposleni prijavljuje
meni od lokala se cuva u bazi, a qr link samo otvara odgovarajuci lokal i sto
vlasnik moze kroz panel: 
da dodaje, mijenja i uklanja proizvode
mijenja cijene
pravi kategoriju
brise proizvode koji nisu dostupni ili privremeno uklanja
upravlja stolovima, zaposlenima i narudzbinama
sve promjene se upisuju u bazu i prikazuu gostima koji otvore meni
u panelu lokala, ima posebna opcija za qr kodove i stolove: dodavanje jednog ili vise stolova i njihov naziv(po defaultu sto broj 1,2...ali moze da se izmijeni)
jedinstven qr kod za svaki sto, preuzimanje pojedinacnog qra kao png i preuzimanje svih qr kodova u pdfu za stampanje, tako sto stoji naziv stola koji je stavljen, pise skeniraj i poruci i qr kod, mada moze da napravi izmjenu kako njemu odgovara
moze da deaktivira qr kod
qr kod bi koristio jedinstven stabilan token, tako da promjena cijene ili menija ne trazi ponovno stampanje qr koda
generisanje kodova obavljamo unutar aplikacije bez placenog qr servisa
osoblje lokala: oni imaju svoj panel dje vide sve stolove, dje im stizu aktivne porduzbine i one koje su vec iznijeli. pise im i prije koliko minuta je stigla nova porudzbina, a kada stigne, ima zvucni efekat notifikacije da je stigla nova porudzbina
podesavanje zvuka, jacine sve moze da se podesi. zaposleni moze samo da oznaci proizvod kao nema trenutno i da ga vrati, a cijene brisanje i kategorije samo vlasnik moze da dira. sve te opcije sto ima zaposleni, ima i vlasnik lokala

znaci, restorani/kafici vide samo svoj meni i njega mogu da podesavaju i nemaju nikakve veze sa drugim lokalima.
ovi imaju svoj profil, svoje zaposlene
drugi svoje

iz ugla svakog korisnika:
super admin (ja) - prijavljujem se sa svojim podacima
imam kontrolu za sve
dodajem i uklanjam sa plana korisnike
imam pristup svemu 

vlasnici lokala:
prijavljuju se sa svojim podacima
imaju mjesto gdje mogu da generisu qr kodove, imaju slike qr koda, pdf, mogu da naprave za stampanje u pdf tipa broj stola, qr kod, skeniraj poruci 
prate porudzbine i sta se desava
mogu da dodaju svog zaposlenog
vide koji zaposleni je prihvatio porudzbinu i ostalo...
mogu da mijenjaju menije, dodaju kategorije, cijene...sve ide automatski u bazu i u meni sa qr kod

zaposleni:
prijavljuju se sa podacima koje je napravio vlasnik
prate koje su aktivne porudzbine, mogu da vide sto su iznosili prije

gosti hotela:
vide qr kod na stolu
po default je na srpski jezik, odnosno na crnogorski, ali moze da mijenjaju na engleski, ruski, njemacki
skeniraju
otvara im se meni
biraju sta ce od proizvoda i dodaje im se u korpu pa kad odaberu sve sto hoce onda porucuju
to stize u porudzbinama i zaposleni i vlasnik moze da vidi to
ima opcije da pozove konobara, da poruci, opciju zeli da plati karticom/kesom
u korpi vidi svoju porudzbinu i kada poruci, moze da poruci dodatno
ima napomene da stavi ukoliko ima da napomene nesto, tipa bez ove salagte ili slicno
sve treba da bude jednostavno za koriscenje
pa i landing page nasa treba da bude sa pametnim dizajnom, lottie animacija, svg ikonice samostalno kreirane
sta nudimo
neke animacije kako sve funkcionise, kako sve funkcionise, sta se dobija
neka sve bude na srpskom, ali da ima dugme prevoda na engleski
pitanja koja se dobijaju sta je ovo i slicno, ovo trebamo isto sve fino napraviti, mozda da bude nesto kao orange-dark i interface moze da imaju i dashboard i ovo stolovi, kategorije, items, menu

ali ne treba ni previse da bude, jednostavno i jasno
nudimo 30dana probne verzije
neki nas kontakt
kad se korisnik registruje, samo username, mail i password, pa se moze prijavljivati i sa usernameom
treba da bude i link sto se skenira sa qr kodom, lijepo rasporedjene kategorije sa lijepom slikom, sve jednostavno za koriscenje i lako

 i tokom ovom cmd-a uvijek mi pisi na srpskom jeziku kao i fajlove i sve pravi na srpskom
