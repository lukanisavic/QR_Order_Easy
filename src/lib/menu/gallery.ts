/** Ugrađena galerija slika kategorija (F031). Sve slike: Unsplash License (slobodna komercijalna upotreba, bez obaveze navođenja autora). Izvor svake slike je zapisan ovdje i u public/galerija/IZVORI.md. */
export type GalleryImage = { key: string; label: string; file: string; unsplashFile: string; author: string; authorUrl: string; sourceUrl: string; license: string };

// F214: ključ "pice" i fajl pice.webp su fotografija pice (pizza). Ključ se ne mijenja: čuvaju ga postojeće kategorije i CHECK u bazi.
export const GALLERY_LICENSE = "Unsplash License";
export const GALLERY_LICENSE_URL = "https://unsplash.com/license";
export const GALLERY_PUBLIC_DIR = "/galerija";

export const GALLERY: readonly GalleryImage[] = [
  { key: "kafa", label: "Kafa", file: "kafa.webp", unsplashFile: "photo-1610632380989-680fe40816c6", author: "Ante Samarzija", authorUrl: "https://unsplash.com/@antesamarzija", sourceUrl: "https://unsplash.com/photos/white-ceramic-teacup-with-coffee-beans-lsmu0rUhUOk", license: GALLERY_LICENSE },
  { key: "sokovi", label: "Sokovi", file: "sokovi.webp", unsplashFile: "photo-1600271886742-f049cd451bba", author: "ABHISHEK HAJARE", authorUrl: "https://unsplash.com/@abhishek_hajare", sourceUrl: "https://unsplash.com/photos/orange-juice-in-clear-drinking-glass-kkrXVKK-jhg", license: GALLERY_LICENSE },
  { key: "pivo", label: "Pivo", file: "pivo.webp", unsplashFile: "photo-1608270586620-248524c67de9", author: "engin akyurt", authorUrl: "https://unsplash.com/@enginakyurt", sourceUrl: "https://unsplash.com/photos/clear-glass-beer-mug-with-beer-3ORoQEJY9LA", license: GALLERY_LICENSE },
  { key: "kokteli", label: "Kokteli", file: "kokteli.webp", unsplashFile: "photo-1609951651556-5334e2706168", author: "No Revisions", authorUrl: "https://unsplash.com/@norevisions", sourceUrl: "https://unsplash.com/photos/cocktail-with-lime-and-rosemary-garnish-gA81ZTsql68", license: GALLERY_LICENSE },
  { key: "dorucak", label: "Doručak", file: "dorucak.webp", unsplashFile: "photo-1610015644714-60076be69b30", author: "Defne Kucukmustafa", authorUrl: "https://unsplash.com/@gvdixx", sourceUrl: "https://unsplash.com/photos/pancake-with-strawberry-on-white-ceramic-plate-7P7jEzRmJIU", license: GALLERY_LICENSE },
  { key: "sendvici", label: "Sendviči", file: "sendvici.webp", unsplashFile: "photo-1553909489-cd47e0907980", author: "Mae Mu", authorUrl: "https://unsplash.com/@picoftasty", sourceUrl: "https://unsplash.com/photos/sandwich-on-white-surface-IZ0LRt1khgM", license: GALLERY_LICENSE },
  { key: "pice", label: "Pizze", file: "pice.webp", unsplashFile: "photo-1513104890138-7c749659a591", author: "Ivan Torres", authorUrl: "https://unsplash.com/@iavnt", sourceUrl: "https://unsplash.com/photos/cheese-pizza-with-tomatoes-and-rosemary-MQUqbmszGGM", license: GALLERY_LICENSE },
  { key: "salate", label: "Salate", file: "salate.webp", unsplashFile: "photo-1512621776951-a57141f2eefd", author: "Anna Pelzer", authorUrl: "https://unsplash.com/@annapelzer", sourceUrl: "https://unsplash.com/photos/bowl-of-vegetable-salads-IGfIGP5ONV0", license: GALLERY_LICENSE },
  { key: "deserti", label: "Deserti", file: "deserti.webp", unsplashFile: "photo-1588195538326-c5b1e9f80a1b", author: "American Heritage Chocolate", authorUrl: "https://unsplash.com/@americanheritagechocolate", sourceUrl: "https://unsplash.com/photos/white-cake-with-chocolate-syrup-on-white-ceramic-plate-vdx5hPQhXFk", license: GALLERY_LICENSE },
  { key: "glavna-jela", label: "Glavna jela", file: "glavna-jela.webp", unsplashFile: "photo-1600891964092-4316c288032e", author: "Tim Toomey", authorUrl: "https://unsplash.com/@covertnine", sourceUrl: "https://unsplash.com/photos/grilled-meat-on-white-ceramic-plate-pe9dvM1rQkM", license: GALLERY_LICENSE },
  { key: "supe", label: "Supe", file: "supe.webp", unsplashFile: "photo-1476718406336-bb5a9690ee2a", author: "Cala", authorUrl: "https://unsplash.com/@calajay", sourceUrl: "https://unsplash.com/photos/soup-bowls-with-feta-and-seeds-w6ftFbPCs9I", license: GALLERY_LICENSE },
  { key: "rostilj", label: "Roštilj", file: "rostilj.webp", unsplashFile: "photo-1555939594-58d7cb561ad1", author: "Victoria Shes", authorUrl: "https://unsplash.com/@victoriakosmo", sourceUrl: "https://unsplash.com/photos/grilled-meat-and-vegetable-on-the-table-UC0HZdUitWY", license: GALLERY_LICENSE },
  { key: "tjestenina", label: "Tjestenina", file: "tjestenina.webp", unsplashFile: "photo-1621996346565-e3dbc646d9a9", author: "Ben Lei", authorUrl: "https://unsplash.com/@bleiplays33", sourceUrl: "https://unsplash.com/photos/penne-pasta-with-meat-sauce-flFd8L7_B3g", license: GALLERY_LICENSE },
  { key: "burgeri", label: "Burgeri", file: "burgeri.webp", unsplashFile: "photo-1568901346375-23c9450c58cd", author: "amirali mirhashemian", authorUrl: "https://unsplash.com/@amir_v_ali", sourceUrl: "https://unsplash.com/photos/burger-with-lettuce-and-tomatoes-sc5sTPMrVfk", license: GALLERY_LICENSE },
  { key: "vino", label: "Vino", file: "vino.webp", unsplashFile: "photo-1769140243164-b677642e9279", author: "Kingsley Tsang", authorUrl: "https://unsplash.com/@kingsley0709", sourceUrl: "https://unsplash.com/photos/red-wine-being-poured-into-a-glass-4_tFEKumJWA", license: GALLERY_LICENSE },
  { key: "caj", label: "Čaj", file: "caj.webp", unsplashFile: "photo-1610478506025-8110cc8f1986", author: "Matheus Bardemaker", authorUrl: "https://unsplash.com/@matheus_bardemaker", sourceUrl: "https://unsplash.com/photos/white-ceramic-cup-on-white-ceramic-saucer-wn6CTPy5E6Q", license: GALLERY_LICENSE },
];

export function galleryUrl(img: Pick<GalleryImage, "file">): string {
  return `${GALLERY_PUBLIC_DIR}/${img.file}`;
}

export function findGalleryImage(key: unknown): GalleryImage | null {
  if (typeof key !== "string") return null;
  return GALLERY.find((g) => g.key === key) ?? null;
}

/** Je li url jedna od ugrađenih slika galerije (relativna putanja). */
export function isGalleryUrl(url: string | null | undefined): boolean {
  return !!url && GALLERY.some((g) => galleryUrl(g) === url);
}

/** Sadržaj public/galerija/IZVORI.md generisan iz manifesta. */
export function renderSources(items: readonly GalleryImage[] = GALLERY): string {
  const rows = items.map((g) => `| ${g.file} | ${g.author} | [profil](${g.authorUrl}) | [fotografija](${g.sourceUrl}) | [${g.license}](${GALLERY_LICENSE_URL}) |`);
  return [
    "# Izvori slika galerije kategorija",
    "",
    "Sve slike potiču sa Unsplash-a i dostupne su pod Unsplash licencom (besplatna komercijalna upotreba, bez obaveznog navođenja autora).",
    "Slike su skalirane na 800 px i sačuvane kao WebP. Generisano skriptom scripts/build-gallery.ts — ne mijenjati ručno.",
    "",
    "| Fajl | Autor | Autor (link) | Izvor (link) | Licenca |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
}
