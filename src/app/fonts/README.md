# outfit.woff2

Outfit (varijabilni, 400-800), licenca SIL OFL 1.1 (vidi `OFL-Outfit.txt`).
Autori: The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts).

Izvor (preuzeto 2026-12-25, jednokratno; aplikacija ne šalje nijedan zahtjev Google-u):
`https://github.com/google/fonts/tree/main/ofl/outfit` (`Outfit[wght].ttf`, `OFL.txt`).
SHA-256 izvornog fajla: `fc7287273e66929776e2ba54f144fe699080bec29f61bf649d70d871468aeade`.

Podskup (35 KB): osnovna latinica i Latin-1, ČčĆćŠšŽžĐđ, crtice, navodnici, tri tačke, € i ™.
Ostali znakovi (npr. ćirilica) prikazuju se sistemskim fontom.

Ponovno pravljenje (fonttools + brotli):

```
python -m fontTools.varLib.instancer "Outfit[wght].ttf" wght=400:800 -o limited.ttf
python -m fontTools.subset limited.ttf --unicodes="U+0020-007E,U+00A0-00FF,U+0106-0107,U+010C-010D,U+0110-0111,U+0160-0161,U+017D-017E,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2039-203A,U+20AC,U+2122,U+2212" --layout-features="kern,liga,tnum,case,mark,mkmk,ccmp,locl" --flavor=woff2 --output-file=outfit.woff2
```
