// @vitest-environment node
// F086 (AS-164): živa provjera da je demo lokal u bazi (samo čitanje; test ne pravi i ne briše ništa).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { liveOpts } from "../helpers/live-fixtures";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

describe.skipIf(!url || !secret)("AS-164 demo lokal (živa baza, samo čitanje)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  it("AS-164 demo lokal ima kategorije sa slikama, proizvode, 6 stolova, vlasnika i zaposlenog", async (ctx) => {
    const own = await admin.from("profiles").select("venue_id").eq("username", "demo.vlasnik").maybeSingle();
    // Lokalna/CI baza nema demo lokal (seed se pokreće samo na pravom projektu): tamo se test preskače.
    if (!own.data) return ctx.skip();
    const staff = await admin.from("profiles").select("venue_id,role").eq("username", "demo.konobar").maybeSingle();
    const venueId = own.data?.venue_id as string;
    expect(venueId).toBeTruthy();
    expect(staff.data).toMatchObject({ venue_id: venueId, role: "staff" });
    const v = await admin.from("venues").select("name,status").eq("id", venueId).single();
    expect(v.data).toMatchObject({ name: "Caffe Bar Demo", status: "active" });
    const cats = await admin.from("categories").select("image_url").eq("venue_id", venueId);
    expect((cats.data ?? []).length).toBeGreaterThanOrEqual(5);
    expect((cats.data ?? []).every((c) => String(c.image_url).startsWith("/galerija/"))).toBe(true);
    const prods = await admin.from("products").select("id", { count: "exact", head: true }).eq("venue_id", venueId);
    expect(prods.count).toBe(25);
    const tbls = await admin.from("tables").select("id", { count: "exact", head: true }).eq("venue_id", venueId);
    expect(tbls.count).toBe(6);
  });
});
