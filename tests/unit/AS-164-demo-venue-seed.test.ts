// @vitest-environment node
// F086 (AS-164): demo lokal. Logika sa lažnom (memorijskom) bazom; živi rezultat provjerava poseban test ispod.
import { describe, expect, it } from "vitest";
import {
  DEMO_CATEGORIES,
  DEMO_OWNER_EMAIL,
  DEMO_OWNER_USERNAME,
  DEMO_PRODUCT_COUNT,
  DEMO_STAFF_EMAIL,
  DEMO_STAFF_USERNAME,
  DEMO_TABLE_COUNT,
  DEMO_VENUE_NAME,
  demoContentSchema,
  readDemoConfig,
  seedDemoVenue,
  type DemoAdmin,
} from "@/lib/demo/demo-venue";
import { STAFF_EMAIL_DOMAIN } from "@/lib/auth/register-schema";
import { staffEmail } from "@/lib/auth/staff";
import { isTestUserEmail, isTestVenue, selectUsers, selectVenues } from "../../scripts/test-data-rules.mjs";

type Row = Record<string, unknown> & { id: string };
function fakeDb(failOn?: string) {
  let n = 0;
  const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const t = { venues: [] as Row[], profiles: [] as Row[], users: [] as Row[], categories: [] as Row[], products: [] as Row[], tables: [] as Row[] };
  const ok = <T,>(data: T) => Promise.resolve({ data, error: null });
  const bad = () => Promise.resolve({ data: null, error: { message: "boom" } });
  const del = (rows: Row[], i: string) => { const k = rows.findIndex((r) => r.id === i); if (k >= 0) rows.splice(k, 1); return Promise.resolve({ error: null }); };
  const ins = (kind: string, rows: Row[], v: object) => { if (failOn === kind) return bad(); const r = { id: id(), ...v } as Row; rows.push(r); return ok({ id: r.id }); };
  const admin: DemoAdmin = {
    findProfile: (u) => ok((t.profiles.find((p) => p.username === u) as { id: string; role: string; venue_id: string | null } | undefined) ?? null),
    findAuthUser: (email) => { const u = t.users.find((x) => x.email === email); return ok(u ? { id: u.id, hasProfile: t.profiles.some((p) => p.id === u.id) } : null); },
    // Kao prava Auth baza: ista adresa se ne može upisati dvaput.
    createUser: (a) => { if (failOn === "user") return bad(); if (t.users.some((x) => x.email === a.email)) return Promise.resolve({ data: null, error: { message: "email_exists" } }); const r = { id: id(), email: a.email }; t.users.push(r); return ok({ id: r.id }); },
    deleteUser: (i) => del(t.users, i),
    insertVenue: (v) => ins("venue", t.venues, v),
    deleteVenueRow: (i) => del(t.venues, i),
    insertProfile: (p) => (failOn === "profile" ? Promise.resolve({ error: { message: "x" } }) : (t.profiles.push({ ...p }), Promise.resolve({ error: null }))),
    deleteProfile: (i) => del(t.profiles, i),
    getVenue: (i) => ok((t.venues.find((v) => v.id === i) as { paid_until: string | null } | undefined) ?? null),
    setPaidUntil: (i, d) => { const v = t.venues.find((x) => x.id === i); if (v) v.paid_until = d; return Promise.resolve({ error: null }); },
    listCategories: (v) => ok(t.categories.filter((c) => c.venue_id === v) as { id: string; name: string; position: number }[]),
    // Kao prava šema: unique(venue_id, position).
    insertCategory: (c) => (t.categories.some((x) => x.venue_id === c.venue_id && x.position === c.position) ? Promise.resolve({ data: null, error: { message: "categories_venue_position_key" } }) : ins("category", t.categories, c)),
    deleteCategory: (i) => del(t.categories, i),
    listProducts: (v) => ok(t.products.filter((c) => c.venue_id === v) as { id: string; category_id: string; name: string; position: number }[]),
    insertProduct: (p) => (failOn === "product" && t.products.length >= 3 ? bad() : ins("productX", t.products, p)),
    deleteProduct: (i) => del(t.products, i),
    listTables: (v) => ok(t.tables.filter((c) => c.venue_id === v) as { id: string; number: number }[]),
    insertTable: (x) => ins("table", t.tables, x),
    deleteTable: (i) => del(t.tables, i),
  };
  /** Brisanje lokala kao u bazi: redovi i profili se kaskadno brišu, auth nalozi OSTAJU. */
  const dropVenue = (vid: string) => {
    for (const rows of [t.profiles, t.categories, t.products, t.tables]) for (let k = rows.length - 1; k >= 0; k--) if (rows[k].venue_id === vid) rows.splice(k, 1);
    del(t.venues, vid);
  };
  return { t, admin, dropVenue };
}
const snapshot = (t: ReturnType<typeof fakeDb>["t"]) => JSON.stringify(t);

describe("AS-164 demo lokal: sadržaj", () => {
  it("AS-164 sadrži kategorije sa slikama iz galerije, ~25 proizvoda i 6 stolova", () => {
    expect(DEMO_CATEGORIES.length).toBeGreaterThanOrEqual(5);
    // F221: galerija nema fotografiju za Predjela (ikonica, kao na odobrenom ekranu); sve ostale imaju sliku iz galerije.
    expect(DEMO_CATEGORIES.filter((c) => c.image === null).map((c) => c.name)).toEqual(["Predjela"]);
    for (const c of DEMO_CATEGORIES) if (c.image !== null) expect(c.image).toMatch(/^\/galerija\/[a-z-]+\.webp$/);
    expect(DEMO_PRODUCT_COUNT).toBe(46);
    expect(DEMO_TABLE_COUNT).toBe(6);
    expect(DEMO_VENUE_NAME).toBe("Caffe Bar Demo");
    expect(demoContentSchema.safeParse(DEMO_CATEGORIES).success).toBe(true);
  });
  it("AS-164 slike iz galerije stvarno postoje u public/galerija", async () => {
    const { existsSync } = await import("node:fs");
    for (const c of DEMO_CATEGORIES) if (c.image !== null) expect(existsSync(`public${c.image}`)).toBe(true);
  });
  it("AS-164 neispravan sadržaj (dupli naziv, cijena 0, tuđa slika) se odbija", () => {
    const base = DEMO_CATEGORIES[0];
    expect(demoContentSchema.safeParse([base, base]).success).toBe(false);
    expect(demoContentSchema.safeParse([{ ...base, products: [{ name: "a", description: "", price: 0 }] }]).success).toBe(false);
    expect(demoContentSchema.safeParse([{ ...base, image: "https://x.test/a.png" }]).success).toBe(false);
    expect(demoContentSchema.safeParse([{ ...base, products: [base.products[0], base.products[0]] }]).success).toBe(false);
  });
  it("AS-164 korisnička imena nemaju '-' i adrese slijede pravila aplikacije", () => {
    expect(DEMO_OWNER_USERNAME).toMatch(/^[a-z0-9._]{3,30}$/);
    expect(DEMO_STAFF_USERNAME).toMatch(/^[a-z0-9._]{3,30}$/);
    expect(DEMO_STAFF_EMAIL).toBe(staffEmail(DEMO_STAFF_USERNAME));
    expect(DEMO_STAFF_EMAIL.endsWith(`@${STAFF_EMAIL_DOMAIN}`)).toBe(true);
    expect(DEMO_OWNER_EMAIL.endsWith(`@${STAFF_EMAIL_DOMAIN}`)).toBe(false);
  });
});

describe("AS-164 demo lokal: punjenje", () => {
  it("AS-164 pravi lokal, vlasnika, zaposlenog, kategorije sa slikama, proizvode i stolove", async () => {
    const { t, admin } = fakeDb();
    const r = await seedDemoVenue(admin, { DEMO_OWNER_PASSWORD: "Lozinka-123", DEMO_STAFF_PASSWORD: "Lozinka-456" });
    expect(r.ok).toBe(true);
    expect(t.venues).toHaveLength(1);
    expect(t.venues[0]).toMatchObject({ name: "Caffe Bar Demo", status: "active" });
    expect(t.profiles.map((p) => `${p.role}:${p.username}`).sort()).toEqual(["owner:demo.vlasnik", "staff:demo.konobar"]);
    expect(t.profiles.every((p) => p.venue_id === t.venues[0].id)).toBe(true);
    expect(t.categories.every((c) => c.name === "Predjela" ? c.image_url === null : String(c.image_url).startsWith("/galerija/"))).toBe(true);
    expect(t.products).toHaveLength(46);
    expect(t.tables.map((x) => x.number).sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(t.products.every((p) => t.categories.some((c) => c.id === p.category_id))).toBe(true);
  });
  it("AS-164 ponovno pokretanje je idempotentno: nema duplikata, ništa se ne mijenja", async () => {
    const { t, admin } = fakeDb();
    await seedDemoVenue(admin, {});
    const before = snapshot(t);
    const r = await seedDemoVenue(admin, {});
    expect(r.ok && r.summary).toMatchObject({ venue: "exists", owner: "exists", staff: "exists", categoriesAdded: 0, productsAdded: 0, tablesAdded: 0, generatedPasswords: {} });
    expect(snapshot(t)).toBe(before);
  });
  it("AS-164 dopunjuje samo ono što fali (obrisan stol i proizvod)", async () => {
    const { t, admin } = fakeDb();
    await seedDemoVenue(admin, {});
    t.tables.pop();
    t.products.pop();
    const r = await seedDemoVenue(admin, {});
    expect(r.ok && r.summary).toMatchObject({ tablesAdded: 1, productsAdded: 1, categoriesAdded: 0 });
    expect(t.tables).toHaveLength(6);
    expect(t.products).toHaveLength(46);
  });
  it("AS-164 generisane lozinke se vraćaju samo kad nisu zadate i samo za nove naloge", async () => {
    const { admin } = fakeDb();
    const a = await seedDemoVenue(admin, { DEMO_OWNER_PASSWORD: "Lozinka-123" });
    expect(a.ok && a.summary.generatedPasswords.owner).toBeUndefined();
    expect(a.ok && a.summary.generatedPasswords.staff).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });
  it("AS-164 tuđi lokal sa istim nazivom se ne dira i ne koristi", async () => {
    const { t, admin } = fakeDb();
    t.venues.push({ id: "real-1", name: "Caffe Bar Demo", status: "active" });
    t.categories.push({ id: "real-c", venue_id: "real-1", name: "Kafa" });
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(true);
    expect(t.venues).toHaveLength(2);
    expect(t.categories.filter((c) => c.venue_id === "real-1")).toHaveLength(1);
    expect(t.products.some((p) => p.venue_id === "real-1")).toBe(false);
  });
  it("AS-164 zauzeto korisničko ime druge uloge: greška i ništa se ne upisuje", async () => {
    const { t, admin } = fakeDb();
    t.profiles.push({ id: "x", username: "demo.vlasnik", role: "staff", venue_id: null });
    const before = snapshot(t);
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(false);
    expect(snapshot(t)).toBe(before);
  });
  it.each(["venue", "user", "profile", "category", "table", "product"])("AS-164 greška pri koraku '%s' briše sve napravljeno (bez djelimičnih podataka)", async (step) => {
    const { t, admin } = fakeDb(step);
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(false);
    expect(t).toEqual({ venues: [], profiles: [], users: [], categories: [], products: [], tables: [] });
  });
  it("AS-164 izuzetak iz baze (mreža) daje grešku bez bacanja i čisti", async () => {
    const { t, admin } = fakeDb();
    admin.listTables = () => Promise.reject(new Error("network"));
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(false);
    expect(t.venues).toHaveLength(0);
    expect(t.users).toHaveLength(0);
  });
  it("AS-164 greška čitanja postojećih redova daje jasnu poruku", async () => {
    const { admin } = fakeDb();
    const e = () => Promise.resolve({ data: null, error: { message: "denied" } });
    for (const k of ["findProfile", "listCategories", "listProducts", "listTables"] as const) {
      const a = { ...admin, [k]: e } as DemoAdmin;
      const r = await seedDemoVenue(a, {});
      expect(r.ok).toBe(false);
    }
  });
});

describe("AS-164 demo lokal: ponovno punjenje (F197)", () => {
  const dan = (d: string) => new Date(`${d}T12:00:00Z`);

  it("AS-164 lažna baza kao prava: duple adrese i duple pozicije kategorija se odbijaju", async () => {
    const { admin } = fakeDb();
    await admin.createUser({ email: "a@example.invalid", password: "x" });
    expect((await admin.createUser({ email: "a@example.invalid", password: "x" })).error).toBeTruthy();
    const c = { venue_id: "v", name: "A", position: 1, image_url: "/galerija/kafa.webp" };
    expect((await admin.insertCategory(c)).error).toBeNull();
    expect((await admin.insertCategory({ ...c, name: "B" })).error).toBeTruthy();
  });

  it("AS-164 poslije brisanja lokala seed ponovo uspijeva: zaostali nalozi bez profila se uklanjaju", async () => {
    const { t, admin, dropVenue } = fakeDb();
    await seedDemoVenue(admin, {});
    const oldUsers = t.users.map((u) => u.id);
    dropVenue(t.venues[0].id);
    expect(t.users).toHaveLength(2);
    const r = await seedDemoVenue(admin, {});
    expect(r.ok && r.summary).toMatchObject({ venue: "created", owner: "created", staff: "created", productsAdded: 46, tablesAdded: 6 });
    expect(t.users.map((u) => u.email).sort()).toEqual([DEMO_STAFF_EMAIL, DEMO_OWNER_EMAIL].sort());
    expect(t.users.some((u) => oldUsers.includes(u.id))).toBe(false);
  });

  it("AS-164 demo adresa na nalogu sa drugim profilom: greška, nalog se ne briše i ništa se ne upisuje", async () => {
    const { t, admin } = fakeDb();
    t.users.push({ id: "u1", email: DEMO_STAFF_EMAIL });
    t.profiles.push({ id: "u1", username: "neko.drugi", role: "staff", venue_id: "tudji" });
    const before = snapshot(t);
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(false);
    expect(snapshot(t)).toBe(before);
  });

  it("AS-164 greška provjere adrese ili brisanja zaostalog naloga: ništa se ne upisuje", async () => {
    for (const broken of ["findAuthUser", "deleteUser"] as const) {
      const { t, admin } = fakeDb();
      t.users.push({ id: "orphan", email: DEMO_OWNER_EMAIL });
      const a = { ...admin, [broken]: () => Promise.resolve({ data: null, error: { message: "x" } }) } as DemoAdmin;
      const r = await seedDemoVenue(a, {});
      expect(r.ok).toBe(false);
      expect(t.venues).toHaveLength(0);
    }
  });

  it("AS-164 obrisana kategorija se vraća iza trenutnog maksimuma (bez sudara pozicija)", async () => {
    const { t, admin } = fakeDb();
    await seedDemoVenue(admin, {});
    // Kao živi demo: pozicije 0..6, pa druga kategorija (nekad ci+1) sjedi na mjestu koje bi stari kod uzeo.
    t.categories.forEach((c, i) => (c.position = i));
    const [first] = t.categories.splice(0, 1);
    t.products.splice(0, t.products.length, ...t.products.filter((p) => p.category_id !== first.id));
    const r = await seedDemoVenue(admin, {});
    expect(r.ok && r.summary).toMatchObject({ categoriesAdded: 1, productsAdded: 5 });
    expect(t.categories.find((c) => c.name === first.name)?.position).toBe(DEMO_CATEGORIES.length);
    expect(new Set(t.categories.map((c) => c.position)).size).toBe(t.categories.length);
  });

  it("AS-164 obrisan proizvod se vraća iza maksimuma svoje kategorije", async () => {
    const { t, admin } = fakeDb();
    await seedDemoVenue(admin, {});
    const [first] = t.products.splice(0, 1);
    await seedDemoVenue(admin, {});
    expect(t.products.find((p) => p.name === first.name)?.position).toBe(5);
  });

  it("AS-164 nalog demo.konobar iz drugog lokala: greška i ništa se ne mijenja", async () => {
    const { t, admin } = fakeDb();
    await seedDemoVenue(admin, {});
    t.profiles.find((p) => p.username === DEMO_STAFF_USERNAME)!.venue_id = "drugi-lokal";
    const before = snapshot(t);
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("ne pripada demo lokalu");
    expect(snapshot(t)).toBe(before);
  });

  it("AS-164 svako ponovno pokretanje produžava paid_until, a duži rok ne skraćuje", async () => {
    const { t, admin } = fakeDb();
    await seedDemoVenue(admin, {}, dan("2026-01-10"));
    expect(t.venues[0].paid_until).toBe("2027-01-10");
    await seedDemoVenue(admin, {}, dan("2026-12-01"));
    expect(t.venues[0].paid_until).toBe("2027-12-01");
    t.venues[0].paid_until = "2030-01-01";
    await seedDemoVenue(admin, {}, dan("2026-12-02"));
    expect(t.venues[0].paid_until).toBe("2030-01-01");
    t.venues[0].paid_until = null;
    await seedDemoVenue(admin, {}, dan("2026-12-02"));
    expect(t.venues[0].paid_until).toBe("2027-12-02");
  });

  it("AS-164 neuspjelo čitanje ili produženje roka je greška", async () => {
    for (const broken of ["getVenue", "setPaidUntil"] as const) {
      const { admin } = fakeDb();
      await seedDemoVenue(admin, {}, dan("2026-01-10"));
      const a = { ...admin, [broken]: () => Promise.resolve({ data: null, error: { message: "x" } }) } as DemoAdmin;
      expect((await seedDemoVenue(a, {}, dan("2026-06-01"))).ok).toBe(false);
    }
  });

  it("AS-164 greške poništavanja (vraćene i bačene) ulaze u poruku, a ostala brisanja se i dalje izvršavaju", async () => {
    const { t, admin } = fakeDb("table");
    admin.deleteVenueRow = () => Promise.resolve({ error: { message: "zabranjeno" } });
    admin.deleteUser = () => Promise.reject(new Error("mreza"));
    const r = await seedDemoVenue(admin, {});
    expect(r.ok).toBe(false);
    const msg = r.ok ? "" : r.error;
    expect(msg).toContain("Sto 1 nije kreiran");
    expect(msg).toContain("zabranjeno");
    expect(msg).toContain(`nalog ${DEMO_OWNER_EMAIL}: mreza`);
    expect(t.categories).toHaveLength(0);
    expect(t.products).toHaveLength(0);
  });
});

describe("AS-164 demo lokal: env", () => {
  const base = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "k" };
  it("AS-164 traži URL i tajni ključ, vraća samo imena", () => {
    const r = readDemoConfig({});
    expect(r).toEqual({ ok: false, missing: ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"], invalid: [] });
  });
  it("AS-164 lozinke su opcione; prazne se ignorišu; prekratka je neispravna (bez vrijednosti u poruci)", () => {
    expect(readDemoConfig({ ...base, DEMO_OWNER_PASSWORD: "  " }).ok).toBe(true);
    const bad = readDemoConfig({ ...base, DEMO_STAFF_PASSWORD: "short" });
    expect(bad).toEqual({ ok: false, missing: [], invalid: ["DEMO_STAFF_PASSWORD"] });
    expect(JSON.stringify(bad)).not.toContain("short");
    expect(readDemoConfig({ ...base, DEMO_OWNER_PASSWORD: "Lozinka-123" }).ok).toBe(true);
  });
});

describe("AS-164 demo lokal nije test podatak (teardown ga nikad ne briše)", () => {
  it("AS-164 pravila za test podatke ne biraju demo korisnike ni lokal, sa bilo kojom oznakom pokretanja", () => {
    for (const tag of [undefined, "abc", "demo"]) {
      expect(isTestUserEmail(DEMO_OWNER_EMAIL, tag)).toBe(false);
      expect(isTestUserEmail(DEMO_STAFF_EMAIL, tag)).toBe(false);
      expect(isTestVenue({ name: DEMO_VENUE_NAME }, [DEMO_OWNER_EMAIL], tag)).toBe(false);
      const venues = [{ id: "v", name: DEMO_VENUE_NAME }];
      expect(selectVenues(venues, new Map([["v", [DEMO_OWNER_EMAIL, DEMO_STAFF_EMAIL]]]), tag)).toEqual([]);
      expect(selectUsers([{ id: "1", email: DEMO_OWNER_EMAIL }, { id: "2", email: DEMO_STAFF_EMAIL }], tag)).toEqual([]);
    }
  });
});

describe("F213 demo lokal: grupe kategorija", () => {
  it("test_AS_198_seeded_categories_are_written_with_their_group", async () => {
    const db = fakeDb();
    expect((await seedDemoVenue(db.admin, {})).ok).toBe(true);
    const written = Object.fromEntries(db.t.categories.map((c) => [c.name as string, c.menu_group]));
    expect(written).toEqual(Object.fromEntries(DEMO_CATEGORIES.map((c) => [c.name, c.group])));
    expect(written["Sendviči"]).toBe("hrana");
    expect(written["Kafa"]).toBe("pice");
  });
});
