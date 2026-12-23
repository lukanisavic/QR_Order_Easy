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
    createUser: (a) => { if (failOn === "user") return bad(); const r = { id: id(), email: a.email }; t.users.push(r); return ok({ id: r.id }); },
    deleteUser: (i) => del(t.users, i),
    insertVenue: (v) => ins("venue", t.venues, v),
    deleteVenueRow: (i) => del(t.venues, i),
    insertProfile: (p) => (failOn === "profile" ? Promise.resolve({ error: { message: "x" } }) : (t.profiles.push({ ...p }), Promise.resolve({ error: null }))),
    deleteProfile: (i) => del(t.profiles, i),
    listCategories: (v) => ok(t.categories.filter((c) => c.venue_id === v) as { id: string; name: string }[]),
    insertCategory: (c) => ins("category", t.categories, c),
    deleteCategory: (i) => del(t.categories, i),
    listProducts: (v) => ok(t.products.filter((c) => c.venue_id === v) as { id: string; category_id: string; name: string }[]),
    insertProduct: (p) => (failOn === "product" && t.products.length >= 3 ? bad() : ins("productX", t.products, p)),
    deleteProduct: (i) => del(t.products, i),
    listTables: (v) => ok(t.tables.filter((c) => c.venue_id === v) as { id: string; number: number }[]),
    insertTable: (x) => ins("table", t.tables, x),
    deleteTable: (i) => del(t.tables, i),
  };
  return { t, admin };
}
const snapshot = (t: ReturnType<typeof fakeDb>["t"]) => JSON.stringify(t);

describe("AS-164 demo lokal: sadržaj", () => {
  it("AS-164 sadrži kategorije sa slikama iz galerije, ~25 proizvoda i 6 stolova", () => {
    expect(DEMO_CATEGORIES.length).toBeGreaterThanOrEqual(5);
    for (const c of DEMO_CATEGORIES) expect(c.image).toMatch(/^\/galerija\/[a-z-]+\.webp$/);
    expect(DEMO_PRODUCT_COUNT).toBe(25);
    expect(DEMO_TABLE_COUNT).toBe(6);
    expect(DEMO_VENUE_NAME).toBe("Caffe Bar Demo");
    expect(demoContentSchema.safeParse(DEMO_CATEGORIES).success).toBe(true);
  });
  it("AS-164 slike iz galerije stvarno postoje u public/galerija", async () => {
    const { existsSync } = await import("node:fs");
    for (const c of DEMO_CATEGORIES) expect(existsSync(`public${c.image}`)).toBe(true);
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
    expect(t.categories.every((c) => typeof c.image_url === "string" && String(c.image_url).startsWith("/galerija/"))).toBe(true);
    expect(t.products).toHaveLength(25);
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
    expect(t.products).toHaveLength(25);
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
