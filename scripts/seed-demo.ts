// Pokretanje: npm run seed-demo  (Node 24+ direktno izvršava .ts). Idempotentno: ponovno pokretanje ne pravi duplikate.
// Lozinke: DEMO_OWNER_PASSWORD / DEMO_STAFF_PASSWORD iz .env, ili se generišu i ispišu jednom (samo za nove naloge).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { readDemoConfig, seedDemoVenue, type DemoAdmin } from "../src/lib/demo/demo-venue.ts";

nextEnv.loadEnvConfig(process.cwd());

const cfg = readDemoConfig(process.env);
if (!cfg.ok) {
  if (cfg.missing.length) console.error(`Nedostaje env varijabla: ${cfg.missing.join(", ")}`);
  if (cfg.invalid.length) console.error(`Neispravna env varijabla: ${cfg.invalid.join(", ")}`);
  process.exit(1);
}

const sb = createClient(cfg.data.NEXT_PUBLIC_SUPABASE_URL, cfg.data.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const e = (x: { message: string; code?: string } | null) => (x ? { message: x.message, code: x.code } : null);

const admin: DemoAdmin = {
  findProfile: async (u) => { const r = await sb.from("profiles").select("id, role, venue_id").eq("username", u).maybeSingle(); return { data: r.data, error: e(r.error) }; },
  findAuthUser: async (email) => {
    for (let page = 1; ; page++) {
      const r = await sb.auth.admin.listUsers({ page, perPage: 200 });
      if (r.error) return { data: null, error: e(r.error) };
      const found = r.data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
      if (found) {
        const p = await sb.from("profiles").select("id").eq("id", found.id).maybeSingle();
        return p.error ? { data: null, error: e(p.error) } : { data: { id: found.id, hasProfile: Boolean(p.data) }, error: null };
      }
      if (r.data.users.length === 0) return { data: null, error: null };
    }
  },
  createUser: async (a) => { const r = await sb.auth.admin.createUser({ ...a, email_confirm: true }); return { data: r.data.user ? { id: r.data.user.id } : null, error: e(r.error) }; },
  deleteUser: async (id) => ({ error: e((await sb.auth.admin.deleteUser(id)).error) }),
  insertVenue: async (v) => { const r = await sb.from("venues").insert(v).select("id").single(); return { data: r.data, error: e(r.error) }; },
  deleteVenueRow: async (id) => ({ error: e((await sb.from("venues").delete().eq("id", id)).error) }),
  getVenue: async (id) => { const r = await sb.from("venues").select("paid_until").eq("id", id).maybeSingle(); return { data: r.data, error: e(r.error) }; },
  setPaidUntil: async (id, paidUntil) => ({ error: e((await sb.from("venues").update({ paid_until: paidUntil }).eq("id", id)).error) }),
  insertProfile: async (p) => ({ error: e((await sb.from("profiles").insert(p)).error) }),
  deleteProfile: async (id) => ({ error: e((await sb.from("profiles").delete().eq("id", id)).error) }),
  listCategories: async (v) => { const r = await sb.from("categories").select("id, name, position").eq("venue_id", v); return { data: r.data, error: e(r.error) }; },
  insertCategory: async (c) => { const r = await sb.from("categories").insert(c).select("id").single(); return { data: r.data, error: e(r.error) }; },
  deleteCategory: async (id) => ({ error: e((await sb.from("categories").delete().eq("id", id)).error) }),
  listProducts: async (v) => { const r = await sb.from("products").select("id, category_id, name, position").eq("venue_id", v); return { data: r.data, error: e(r.error) }; },
  insertProduct: async (p) => { const r = await sb.from("products").insert(p).select("id").single(); return { data: r.data, error: e(r.error) }; },
  deleteProduct: async (id) => ({ error: e((await sb.from("products").delete().eq("id", id)).error) }),
  listTables: async (v) => { const r = await sb.from("tables").select("id, number").eq("venue_id", v); return { data: r.data, error: e(r.error) }; },
  insertTable: async (t) => { const r = await sb.from("tables").insert(t).select("id").single(); return { data: r.data, error: e(r.error) }; },
  deleteTable: async (id) => ({ error: e((await sb.from("tables").delete().eq("id", id)).error) }),
};

const result = await seedDemoVenue(admin, cfg.data);
if (!result.ok) {
  console.error(`Demo lokal nije kreiran: ${result.error}`);
  process.exit(1);
}
const s = result.summary;
console.log(`Demo lokal „Caffe Bar Demo“ (${s.venue === "created" ? "kreiran" : "već postoji"}), id ${s.venueId}`);
console.log(`Vlasnik (demo.vlasnik): ${s.owner}; zaposleni (demo.konobar): ${s.staff}`);
console.log(`Dodato: ${s.categoriesAdded} kategorija, ${s.productsAdded} proizvoda, ${s.tablesAdded} stolova.`);
if (s.generatedPasswords.owner) console.log(`Generisana lozinka vlasnika (prikazana samo sada): ${s.generatedPasswords.owner}`);
if (s.generatedPasswords.staff) console.log(`Generisana lozinka zaposlenog (prikazana samo sada): ${s.generatedPasswords.staff}`);
