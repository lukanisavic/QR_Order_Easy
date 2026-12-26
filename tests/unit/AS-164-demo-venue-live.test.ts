// @vitest-environment node
// F086/F197 (AS-164): živa provjera da demo lokal postoji i da se oba demo naloga mogu prijaviti.
// Ne pravi i ne briše podatke (samo prijava, pa odjava te sesije). Na lokalnom/CI steku demo pravi `npm run seed-demo`.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { DEMO_CATEGORIES, DEMO_OWNER_EMAIL, DEMO_OWNER_USERNAME, DEMO_PRODUCT_COUNT, DEMO_STAFF_EMAIL, DEMO_STAFF_USERNAME, DEMO_TABLE_COUNT, DEMO_VENUE_NAME } from "@/lib/demo/demo-venue";
import { liveOpts } from "../helpers/live-fixtures";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

describe.skipIf(!url || !secret)("AS-164 demo lokal (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);

  it("AS-164 demo lokal postoji: kategorije sa slikama, proizvodi, stolovi, vlasnik i zaposleni", async () => {
    const own = await admin.from("profiles").select("venue_id,role").eq("username", DEMO_OWNER_USERNAME).maybeSingle();
    expect(own.error).toBeNull();
    expect(own.data, "Demo lokal ne postoji: pokrenuti `npm run seed-demo`.").toMatchObject({ role: "owner" });
    const venueId = own.data?.venue_id as string;
    expect(venueId).toBeTruthy();
    const staff = await admin.from("profiles").select("venue_id,role").eq("username", DEMO_STAFF_USERNAME).maybeSingle();
    expect(staff.data).toMatchObject({ venue_id: venueId, role: "staff" });
    const v = await admin.from("venues").select("name,status,paid_until").eq("id", venueId).single();
    expect(v.data).toMatchObject({ name: DEMO_VENUE_NAME, status: "active" });
    expect(String(v.data?.paid_until) >= new Date().toISOString().slice(0, 10)).toBe(true);
    const cats = await admin.from("categories").select("image_url").eq("venue_id", venueId);
    expect((cats.data ?? []).filter((c) => String(c.image_url).startsWith("/galerija/")).length).toBeGreaterThanOrEqual(DEMO_CATEGORIES.filter((c) => c.image !== null).length);
    const prods = await admin.from("products").select("id", { count: "exact", head: true }).eq("venue_id", venueId);
    expect(prods.count).toBeGreaterThanOrEqual(DEMO_PRODUCT_COUNT);
    const tbls = await admin.from("tables").select("id", { count: "exact", head: true }).eq("venue_id", venueId);
    expect(tbls.count).toBeGreaterThanOrEqual(DEMO_TABLE_COUNT);
  });

  it.each([
    ["vlasnik", DEMO_OWNER_EMAIL, "DEMO_OWNER_PASSWORD"],
    ["zaposleni", DEMO_STAFF_EMAIL, "DEMO_STAFF_PASSWORD"],
  ])("AS-164 demo %s se prijavljuje lozinkom (signInWithPassword)", async (_who, email, variable) => {
    const password = process.env[variable];
    expect(Boolean(password), `Nedostaje env varijabla ${variable}.`).toBe(true);
    const client = createClient(url!, publishable!, liveOpts);
    const r = await client.auth.signInWithPassword({ email, password: password! });
    expect(r.error?.message ?? null).toBeNull();
    expect(r.data.user?.email).toBe(email);
    await client.auth.signOut({ scope: "local" });
  });
});
