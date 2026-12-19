# F156: Stabilni UI testovi sa toast porukama (CI)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F148
**Follow-up of:** F038, F124 (orkestrator, 2026-12-19)

## Assertion IDs covered
- AS-070: Vlasnik može dodati proizvod sa nazivom, opcionim opisom, cijenom i kategorijom.
- AS-082: Vlasnik može dodati jedan sto, koji dobija podrazumijevani naziv „Sto N“ sa sljedećim slobodnim brojem.
- AS-083: Vlasnik može odjednom dodati više stolova unosom broja stolova.
- AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.

## Problem
CI `verify` pada na nestabilnim testovima koji nisu vezani za izmjenu:
- run 50520613455 (ee40d9f): tests/unit/AS-092-qr-deactivate.test.tsx > test_AS_092_failure_action_error_and_network_show_toast (toast.error pozvan samo jednom);
- run 50170126488 (4d42fed): test_AS_070_failure_forbidden_and_network_errors_show_toast_and_keep_dialog;
- lokalno u punom runu: AS-083 toast test i AS-082-tables-ui.
Vjerovatni uzrok (M4 scrutiny, nije dokazan za sve): drugi klik pogađa dugme koje je još onemogućeno jer je useTransition u toku.

## Rješenje (odluka orkestratora)
- Prije svakog ponovljenog klika čekati da je dugme ponovo omogućeno. Isti obrazac potražiti i popraviti u svim tests/unit fajlovima koji koriste toast i više klikova.
- Uzrok dokazati: pokazati da test pada kad se prelaz namjerno uspori, i da popravljen test tada prolazi.
- Ne rješavati povećanjem timeout-a, `retry` opcijom, preskakanjem ili slabljenjem tvrdnji. Aplikacijski kod mijenjati samo ako je greška stvarno u njemu.
- Ovo preuzima stavke o AS-092/AS-082 iz F124 (M9).

## Clarified implementation
Naslijeđeno od F038 i F124; gdje se razlikuju, važi ovaj fajl.

## Definition of done
- Izmijenjeni fajlovi prolaze 10 uzastopnih pokretanja; puni `npm test` zelen.
- lint, typecheck zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
