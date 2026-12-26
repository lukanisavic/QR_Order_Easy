// F086 (AS-164): demo lokal "Caffe Bar Demo" za prezentacije (vidi ga samo superadmin; nema dugmeta na landingu).
// Čista logika bez importa iz aplikacije (skripta se izvršava direktno u Node-u): sadržaj, provjera unosa i
// idempotentno punjenje preko uskog sučelja (DemoAdmin) koje skripta povezuje sa Supabase admin klijentom.
import { randomBytes } from "node:crypto";
import { z } from "zod";

export const DEMO_VENUE_NAME = "Caffe Bar Demo";
export const DEMO_OWNER_USERNAME = "demo.vlasnik";
export const DEMO_STAFF_USERNAME = "demo.konobar";
// Vlasnik ima običnu adresu koja NIJE test adresa (test podaci počinju sa "test-"), zaposleni internu adresu.
export const DEMO_OWNER_EMAIL = "demo.vlasnik@example.invalid";
export const DEMO_STAFF_EMAIL_DOMAIN = "staff.qr-order-easy.invalid";
export const DEMO_STAFF_EMAIL = `${DEMO_STAFF_USERNAME}@${DEMO_STAFF_EMAIL_DOMAIN}`;
export const DEMO_TABLE_COUNT = 6;

// image: null = galerija nema odgovarajuću fotografiju (meni gosta tada prikazuje ikonicu).
export type DemoCategory = { name: string; image: string | null; group: "pice" | "hrana"; products: { name: string; description: string; price: number }[] };

const p = (name: string, description: string, price: number) => ({ name, description, price });

export const DEMO_CATEGORIES: readonly DemoCategory[] = [
  {
    name: "Kafa",
    image: "/galerija/kafa.webp",
    group: "pice",
    products: [p("Espresso", "Klasični espresso, 7 g svježe mljevene kafe.", 1.2), p("Macchiato", "Espresso sa kapom mliječne pjene.", 1.4), p("Cappuccino", "Espresso, topalo mlijeko i pjena.", 1.8), p("Latte", "Espresso sa dosta kremastog mlijeka.", 2.2), p("Ledena kafa", "Hladna kafa sa ledom i kuglom sladoleda.", 2.8)],
  },
  {
    name: "Sokovi",
    image: "/galerija/sokovi.webp",
    group: "pice",
    products: [p("Pomorandža", "Svježe ceđen sok od pomorandže, 0,3 l.", 3), p("Limunada", "Domaća limunada sa mentom, 0,4 l.", 2.5), p("Gazirani sok", "Izbor gaziranih sokova, 0,25 l.", 2), p("Negazirana voda", "Izvorska voda, 0,33 l.", 1.5)],
  },
  {
    name: "Pivo",
    image: "/galerija/pivo.webp",
    group: "pice",
    products: [p("Točeno pivo 0,3 l", "Svijetlo točeno pivo.", 2), p("Točeno pivo 0,5 l", "Svijetlo točeno pivo.", 2.8), p("Zanatsko pivo", "Lokalno zanatsko pivo, flaša 0,33 l.", 3.5), p("Bezalkoholno pivo", "Flaša 0,33 l.", 2.5)],
  },
  {
    name: "Kokteli",
    image: "/galerija/kokteli.webp",
    group: "pice",
    products: [p("Mojito", "Rum, limeta, nana, soda.", 6), p("Aperol Spritz", "Aperol, prosecco, soda, narandža.", 5.5), p("Gin tonik", "Gin, tonik, limun.", 5)],
  },
  {
    name: "Sendviči",
    image: "/galerija/sendvici.webp",
    group: "hrana",
    products: [p("Tost sa šunkom i sirom", "Topli tost sa šunkom i sirom.", 3), p("Club sendvič", "Piletina, slanina, salata, paradajz.", 5.5), p("Vege sendvič", "Povrće sa humusom na integralnom hljebu.", 4.5)],
  },
  {
    name: "Deserti",
    image: "/galerija/deserti.webp",
    group: "hrana",
    products: [p("Čokoladna torta", "Parče domaće čokoladne torte.", 3.5), p("Palačinke", "Palačinke sa čokoladom i bananom.", 3.5), p("Sladoled", "Tri kugle po izboru.", 3)],
  },
  {
    name: "Čaj",
    image: "/galerija/caj.webp",
    group: "pice",
    products: [p("Zeleni čaj", "Šolja zelenog čaja.", 1.8), p("Planinski čaj", "Šolja planinskog čaja sa medom.", 1.8), p("Voćni čaj", "Šolja voćnog čaja.", 2)],
  },
  // F221 (AS-208): hrana. Nove kategorije idu na kraj, da postojeće u živom demo lokalu ne mijenjaju redoslijed.
  {
    name: "Predjela",
    image: null,
    group: "hrana",
    products: [p("Njeguški pršut i sir", "Njeguški pršut, domaći sir i masline.", 7.5), p("Priganice sa sirom", "Domaće priganice sa mladim sirom i medom.", 4), p("Bruskete", "Paradajz, bosiljak i maslinovo ulje, tri komada.", 4.5)],
  },
  {
    name: "Salate",
    image: "/galerija/salate.webp",
    group: "hrana",
    products: [p("Šopska salata", "Paradajz, krastavac, paprika i bijeli sir.", 4.5), p("Grčka salata", "Feta, masline, paradajz i krastavac.", 5.5), p("Cezar salata", "Piletina, parmezan i krutoni.", 6.5)],
  },
  {
    name: "Pizze",
    image: "/galerija/pice.webp",
    group: "hrana",
    products: [p("Margarita", "Paradajz sos, mocarela i bosiljak.", 7), p("Capricciosa", "Šunka, pečurke i mocarela.", 8.5), p("Quattro formaggi", "Četiri vrste sira.", 9.5), p("Vegetariana", "Povrće sa roštilja i mocarela.", 8)],
  },
  {
    name: "Tjestenina",
    image: "/galerija/tjestenina.webp",
    group: "hrana",
    products: [p("Arrabbiata", "Ljuti sos od paradajza i bijelog luka.", 7), p("Karbonara", "Jaje, panceta i parmezan.", 8.5), p("Bolonjeze", "Sos od mljevene junetine i paradajza.", 8)],
  },
  {
    name: "Roštilj",
    image: "/galerija/rostilj.webp",
    group: "hrana",
    products: [p("Ćevapi", "Deset komada, lepinja, luk i ajvar.", 7), p("Pljeskavica", "Sa lepinjom, lukom i pomfritom.", 7.5), p("Pileći ražnjići", "Sa pomfritom i sosom.", 8), p("Miješano meso", "Plata za dvije osobe.", 18)],
  },
  {
    name: "Glavna jela",
    image: "/galerija/glavna-jela.webp",
    group: "hrana",
    products: [p("Biftek", "Sa pomfritom i ruzmarinom.", 16), p("Bečka šnicla", "Sa pomfritom i limunom.", 9.5), p("Orada na žaru", "Sa blitvom i krompirom.", 14), p("Kačamak", "Sa kajmakom i kiselim mlijekom.", 6.5)],
  },
];

export const DEMO_PRODUCT_COUNT = DEMO_CATEGORIES.reduce((n, c) => n + c.products.length, 0);

const productSchema = z.object({ name: z.string().trim().min(1).max(120), description: z.string().max(1000), price: z.number().positive() });
const categorySchema = z.object({ name: z.string().trim().min(1).max(80), group: z.enum(["pice", "hrana"]), image: z.string().regex(/^\/galerija\/[a-z-]+\.webp$/).nullable(), products: z.array(productSchema).min(1) });
/** Provjera ugrađenog sadržaja (granice kao u šemi baze); bez dupliranih naziva unutar lokala. */
export const demoContentSchema = z
  .array(categorySchema)
  .min(1)
  .superRefine((cats, ctx) => {
    const names = cats.map((c) => c.name);
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", message: "duplicate category" });
    for (const c of cats) {
      const pn = c.products.map((x) => x.name);
      if (new Set(pn).size !== pn.length) ctx.addIssue({ code: "custom", message: "duplicate product" });
    }
  });

/* ---------- env ---------- */
export const DEMO_ENV_KEYS = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"] as const;
const passwordSchema = z.string().min(8).refine((s) => new TextEncoder().encode(s).length <= 72);
const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  DEMO_OWNER_PASSWORD: passwordSchema.optional(),
  DEMO_STAFF_PASSWORD: passwordSchema.optional(),
});
export type DemoConfig = z.infer<typeof envSchema>;
export type DemoConfigResult = { ok: true; data: DemoConfig } | { ok: false; missing: string[]; invalid: string[] };

/** Vraća samo IMENA varijabli koje fale ili su neispravne, nikad vrijednosti. Prazne lozinke se tretiraju kao nezadane. */
export function readDemoConfig(env: Record<string, string | undefined>): DemoConfigResult {
  const missing = DEMO_ENV_KEYS.filter((k) => !env[k] || env[k]!.trim() === "");
  if (missing.length) return { ok: false, missing, invalid: [] };
  const raw = {
    NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SECRET_KEY: env.SUPABASE_SECRET_KEY,
    DEMO_OWNER_PASSWORD: env.DEMO_OWNER_PASSWORD?.trim() ? env.DEMO_OWNER_PASSWORD : undefined,
    DEMO_STAFF_PASSWORD: env.DEMO_STAFF_PASSWORD?.trim() ? env.DEMO_STAFF_PASSWORD : undefined,
  };
  const r = envSchema.safeParse(raw);
  if (!r.success) return { ok: false, missing: [], invalid: [...new Set(r.error.issues.map((i) => String(i.path[0])))] };
  return { ok: true, data: r.data };
}

export function generateDemoPassword(): string {
  return randomBytes(12).toString("base64url");
}

/* ---------- punjenje ---------- */
type Err = { message?: string; code?: string } | null;
type Res<T> = Promise<{ data: T; error: Err }>;
/** Minimalni oblik admin pristupa koji seed koristi (olakšava test bez baze). */
export interface DemoAdmin {
  findProfile(username: string): Res<{ id: string; role: string; venue_id: string | null } | null>;
  /** Auth nalog sa tom adresom (i da li uopšte ima profil); null ako adresa nije zauzeta. */
  findAuthUser(email: string): Res<{ id: string; hasProfile: boolean } | null>;
  createUser(a: { email: string; password: string }): Res<{ id: string } | null>;
  deleteUser(id: string): Promise<{ error: Err }>;
  insertVenue(v: { name: string; status: "active"; paid_until: string }): Res<{ id: string } | null>;
  deleteVenueRow(id: string): Promise<{ error: Err }>;
  getVenue(id: string): Res<{ paid_until: string | null } | null>;
  setPaidUntil(id: string, paidUntil: string): Promise<{ error: Err }>;
  insertProfile(p: { id: string; role: "owner" | "staff"; username: string; display_name: string; venue_id: string }): Promise<{ error: Err }>;
  deleteProfile(id: string): Promise<{ error: Err }>;
  listCategories(venueId: string): Res<{ id: string; name: string; position: number }[] | null>;
  insertCategory(c: { venue_id: string; name: string; position: number; image_url: string | null; menu_group?: "pice" | "hrana" }): Res<{ id: string } | null>;
  deleteCategory(id: string): Promise<{ error: Err }>;
  listProducts(venueId: string): Res<{ id: string; category_id: string; name: string; position: number }[] | null>;
  insertProduct(p: { venue_id: string; category_id: string; name: string; description: string; price: number; position: number }): Res<{ id: string } | null>;
  deleteProduct(id: string): Promise<{ error: Err }>;
  listTables(venueId: string): Res<{ id: string; number: number }[] | null>;
  insertTable(t: { venue_id: string; name: string; number: number }): Res<{ id: string } | null>;
  deleteTable(id: string): Promise<{ error: Err }>;
}

export type DemoSummary = {
  venueId: string;
  venue: "created" | "exists";
  owner: "created" | "exists";
  staff: "created" | "exists";
  categoriesAdded: number;
  productsAdded: number;
  tablesAdded: number;
  /** Lozinke se vraćaju samo za naloge napravljene u ovom pokretanju, a samo ako nisu zadate u .env (ispis jednom). */
  generatedPasswords: { owner?: string; staff?: string };
};
export type DemoResult = { ok: true; summary: DemoSummary } | { ok: false; error: string };

/**
 * Idempotentno pravi demo lokal. Postojeći redovi (po nazivu/broju) se ne dupliraju i ne mijenjaju (osim
 * paid_until, koji se pri svakom pokretanju produžava na godinu dana od danas);
 * ako neki korak padne, briše se SVE što je napravljeno u ovom pokretanju (bez djelimičnih podataka),
 * a neuspjela brisanja se navode u poruci greške.
 * Auth nalog bez profila na fiksnoj demo adresi (ostatak obrisanog lokala) se uklanja i pravi iznova.
 * Lokal se pronalazi preko profila demo vlasnika, nikad po nazivu, pa pravi lokal sa istim imenom ostaje netaknut.
 */
export async function seedDemoVenue(admin: DemoAdmin, cfg: Pick<DemoConfig, "DEMO_OWNER_PASSWORD" | "DEMO_STAFF_PASSWORD">, now: Date = new Date()): Promise<DemoResult> {
  const content = demoContentSchema.safeParse(DEMO_CATEGORIES);
  if (!content.success) return { ok: false, error: "Ugrađeni sadržaj demo lokala nije ispravan." };

  const undo: { what: string; run: () => Promise<{ error: Err }> }[] = [];
  const fail = async (msg: string): Promise<DemoResult> => {
    const left: string[] = [];
    for (const u of undo.reverse()) {
      try {
        const { error } = await u.run();
        if (error) left.push(`${u.what}: ${error.message ?? error.code ?? "nepoznata greška"}`);
      } catch (x) {
        left.push(`${u.what}: ${x instanceof Error ? x.message : "nepoznata greška"}`);
      }
    }
    return { ok: false, error: left.length ? `${msg} Čišćenje nije uspjelo (ručno provjeriti): ${left.join("; ")}.` : msg };
  };

  try {
    const ownerProfile = await admin.findProfile(DEMO_OWNER_USERNAME);
    if (ownerProfile.error) return fail("Provjera demo vlasnika nije uspjela.");
    const staffProfile = await admin.findProfile(DEMO_STAFF_USERNAME);
    if (staffProfile.error) return fail("Provjera demo zaposlenog nije uspjela.");
    if (ownerProfile.data && (ownerProfile.data.role !== "owner" || !ownerProfile.data.venue_id)) return fail(`Korisničko ime ${DEMO_OWNER_USERNAME} već koristi drugi nalog.`);
    if (staffProfile.data && staffProfile.data.role !== "staff") return fail(`Korisničko ime ${DEMO_STAFF_USERNAME} već koristi drugi nalog.`);
    if (staffProfile.data && staffProfile.data.venue_id !== ownerProfile.data?.venue_id) return fail(`Nalog ${DEMO_STAFF_USERNAME} ne pripada demo lokalu.`);

    // Oba naloga se provjeravaju prije ijednog upisa; brišu se samo nalozi BEZ profila na fiksnim demo adresama.
    const leftovers: string[] = [];
    for (const [missing, email] of [[!ownerProfile.data, DEMO_OWNER_EMAIL], [!staffProfile.data, DEMO_STAFF_EMAIL]] as const) {
      if (!missing) continue;
      const found = await admin.findAuthUser(email);
      if (found.error) return fail(`Provjera adrese ${email} nije uspjela.`);
      if (found.data?.hasProfile) return fail(`Adresu ${email} već koristi drugi nalog.`);
      if (found.data) leftovers.push(found.data.id);
    }
    for (const id of leftovers) {
      if ((await admin.deleteUser(id)).error) return fail("Zaostali demo nalog bez profila nije obrisan.");
    }

    const generated: DemoSummary["generatedPasswords"] = {};
    let venueId = ownerProfile.data?.venue_id ?? null;
    const venueState: "created" | "exists" = venueId ? "exists" : "created";
    const paidUntil = new Date(now.getTime() + 365 * 86400000).toISOString().slice(0, 10);

    if (!venueId) {
      const v = await admin.insertVenue({ name: DEMO_VENUE_NAME, status: "active", paid_until: paidUntil });
      if (v.error || !v.data) return fail("Lokal nije kreiran.");
      venueId = v.data.id;
      const vid = venueId;
      undo.push({ what: `lokal ${vid}`, run: () => admin.deleteVenueRow(vid) });
    }
    const vId: string = venueId;

    let ownerState: "created" | "exists" = "exists";
    if (!ownerProfile.data) {
      const password = cfg.DEMO_OWNER_PASSWORD ?? generateDemoPassword();
      const u = await admin.createUser({ email: DEMO_OWNER_EMAIL, password });
      if (u.error || !u.data) return fail("Nalog demo vlasnika nije kreiran (možda adresa već postoji).");
      const uid = u.data.id;
      undo.push({ what: `nalog ${DEMO_OWNER_EMAIL}`, run: () => admin.deleteUser(uid) });
      const pr = await admin.insertProfile({ id: uid, role: "owner", username: DEMO_OWNER_USERNAME, display_name: "Demo vlasnik", venue_id: vId });
      if (pr.error) return fail("Profil demo vlasnika nije kreiran.");
      undo.push({ what: `profil ${DEMO_OWNER_USERNAME}`, run: () => admin.deleteProfile(uid) });
      ownerState = "created";
      if (!cfg.DEMO_OWNER_PASSWORD) generated.owner = password;
    }

    let staffState: "created" | "exists" = "exists";
    if (!staffProfile.data) {
      const password = cfg.DEMO_STAFF_PASSWORD ?? generateDemoPassword();
      const u = await admin.createUser({ email: DEMO_STAFF_EMAIL, password });
      if (u.error || !u.data) return fail("Nalog demo zaposlenog nije kreiran (možda adresa već postoji).");
      const uid = u.data.id;
      undo.push({ what: `nalog ${DEMO_STAFF_EMAIL}`, run: () => admin.deleteUser(uid) });
      const pr = await admin.insertProfile({ id: uid, role: "staff", username: DEMO_STAFF_USERNAME, display_name: "Demo konobar", venue_id: vId });
      if (pr.error) return fail("Profil demo zaposlenog nije kreiran.");
      undo.push({ what: `profil ${DEMO_STAFF_USERNAME}`, run: () => admin.deleteProfile(uid) });
      staffState = "created";
      if (!cfg.DEMO_STAFF_PASSWORD) generated.staff = password;
    }

    const cats = await admin.listCategories(vId);
    if (cats.error || !cats.data) return fail("Čitanje kategorija nije uspjelo.");
    const prods = await admin.listProducts(vId);
    if (prods.error || !prods.data) return fail("Čitanje proizvoda nije uspjelo.");
    const tbls = await admin.listTables(vId);
    if (tbls.error || !tbls.data) return fail("Čitanje stolova nije uspjelo.");

    let categoriesAdded = 0;
    let productsAdded = 0;
    let tablesAdded = 0;
    // Nove pozicije idu IZA postojećeg maksimuma (kategorije: unique(venue_id, position)).
    let categoryPosition = Math.max(0, ...cats.data.map((x) => x.position));
    for (const c of DEMO_CATEGORIES) {
      let cat = cats.data.find((x) => x.name === c.name);
      if (!cat) {
        const r = await admin.insertCategory({ venue_id: vId, name: c.name, position: ++categoryPosition, image_url: c.image, menu_group: c.group });
        if (r.error || !r.data) return fail(`Kategorija „${c.name}“ nije kreirana.`);
        const id = r.data.id;
        undo.push({ what: `kategorija ${c.name}`, run: () => admin.deleteCategory(id) });
        cat = { id, name: c.name, position: categoryPosition };
        categoriesAdded++;
      }
      const catId = cat.id;
      let productPosition = Math.max(-1, ...prods.data.filter((x) => x.category_id === catId).map((x) => x.position));
      for (const pr of c.products) {
        if (prods.data.some((x) => x.category_id === catId && x.name === pr.name)) continue;
        const r = await admin.insertProduct({ venue_id: vId, category_id: catId, name: pr.name, description: pr.description, price: pr.price, position: ++productPosition });
        if (r.error || !r.data) return fail(`Proizvod „${pr.name}“ nije kreiran.`);
        const id = r.data.id;
        undo.push({ what: `proizvod ${pr.name}`, run: () => admin.deleteProduct(id) });
        productsAdded++;
      }
    }
    for (let n = 1; n <= DEMO_TABLE_COUNT; n++) {
      if (tbls.data.some((t) => t.number === n)) continue;
      const r = await admin.insertTable({ venue_id: vId, name: `Sto ${n}`, number: n });
      if (r.error || !r.data) return fail(`Sto ${n} nije kreiran.`);
      const id = r.data.id;
      undo.push({ what: `sto ${n}`, run: () => admin.deleteTable(id) });
      tablesAdded++;
    }

    // Posljednji korak (nema šta poništavati poslije njega); duži postojeći rok se ne skraćuje.
    if (venueState === "exists") {
      const current = await admin.getVenue(vId);
      if (current.error || !current.data) return fail("Čitanje demo lokala nije uspjelo.");
      if (!current.data.paid_until || current.data.paid_until < paidUntil) {
        if ((await admin.setPaidUntil(vId, paidUntil)).error) return fail("Produženje paid_until nije uspjelo.");
      }
    }

    return { ok: true, summary: { venueId: vId, venue: venueState, owner: ownerState, staff: staffState, categoriesAdded, productsAdded, tablesAdded, generatedPasswords: generated } };
  } catch {
    return fail("Neočekivana greška pri kreiranju demo lokala.");
  }
}
