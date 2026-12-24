// @vitest-environment node
// F197 (AS-164): dokaz na PRAVOJ šemi da seed uspijeva i poslije brisanja demo lokala.
// Briše demo lokal, zato radi SAMO na lokalnom/CI Supabase steku (localhost); na živoj bazi se preskače.
import { execFileSync } from "node:child_process";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { DEMO_CATEGORIES, DEMO_OWNER_USERNAME, DEMO_PRODUCT_COUNT, DEMO_TABLE_COUNT } from "@/lib/demo/demo-venue";
import { liveOpts } from "../helpers/live-fixtures";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const local = Boolean(url && secret) && ["localhost", "127.0.0.1"].includes(new URL(url!).hostname);

const seed = () => execFileSync(process.execPath, ["scripts/seed-demo.ts"], { encoding: "utf8", env: process.env, stdio: ["ignore", "pipe", "pipe"] });

describe.skipIf(!local)("AS-164 demo lokal: ponovno punjenje na lokalnom steku", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const demoVenue = async () => (await admin.from("profiles").select("venue_id").eq("username", DEMO_OWNER_USERNAME).maybeSingle()).data?.venue_id as string | undefined;
  const count = async (table: "categories" | "products" | "tables", venueId: string) => (await admin.from(table).select("id", { count: "exact", head: true }).eq("venue_id", venueId)).count;

  it("AS-164 obrisan lokal se ponovo puni, a obrisana kategorija vraća bez sudara pozicija", async () => {
    seed();
    const first = await demoVenue();
    expect(first).toBeTruthy();
    expect((await admin.from("venues").delete().eq("id", first!)).error).toBeNull();
    expect(await demoVenue()).toBeUndefined();

    expect(seed()).toContain("kreiran");
    const second = (await demoVenue())!;
    expect(second).not.toBe(first);
    expect(await count("categories", second)).toBe(DEMO_CATEGORIES.length);
    expect(await count("products", second)).toBe(DEMO_PRODUCT_COUNT);
    expect(await count("tables", second)).toBe(DEMO_TABLE_COUNT);

    // Prva kategorija nestaje, a druga zauzima poziciju 1 koju je stari kod dodjeljivao prvoj.
    const cats = (await admin.from("categories").select("id,name").eq("venue_id", second).order("position")).data!;
    expect((await admin.from("categories").delete().eq("id", cats[0].id)).error).toBeNull();
    expect((await admin.from("categories").update({ position: 1 }).eq("id", cats[1].id)).error).toBeNull();
    await admin.from("venues").update({ paid_until: "2020-01-01" }).eq("id", second);

    seed();
    expect(await demoVenue()).toBe(second);
    expect(await count("categories", second)).toBe(DEMO_CATEGORIES.length);
    expect(await count("products", second)).toBe(DEMO_PRODUCT_COUNT);
    const venue = await admin.from("venues").select("paid_until").eq("id", second).single();
    expect(String(venue.data?.paid_until) > new Date().toISOString().slice(0, 10)).toBe(true);
  }, 120_000);
});
