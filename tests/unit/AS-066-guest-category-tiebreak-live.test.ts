// @vitest-environment node
// F145: gost (anon RPC get_guest_menu) i panel (position, created_at, id) vide isti redosljed kad je position isti.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { loudCleanup } from "../helpers/loud-cleanup";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = liveOpts;

describe.skipIf(!have)("AS-066 F145 tie-breaker kategorija (živa baza)", () => {
  let admin: Client;
  let vid = "";
  let token = "";
  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    const v = await admin.from("venues").insert({ name: `test-f145 ${uniqueSuffix()}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single().throwOnError();
    vid = v.data!.id as string;
    // F139: (venue_id, position) je jedinstveno, pa istu poziciju baza više ne dozvoljava (vidi test ispod);
    // redosljed po poziciji ima prednost nad abecedom i vremenom kreiranja.
    // Abecedno: "A-druga" < "Z-prva", ali created_at je obrnut: "Z-prva" je kreirana prva.
    const t0 = Date.now() - 60_000;
    const c1 = await admin.from("categories").insert({ venue_id: vid, name: "Z-prva", position: 5, created_at: new Date(t0).toISOString() }).select("id").single().throwOnError();
    const c2 = await admin.from("categories").insert({ venue_id: vid, name: "A-druga", position: 6, created_at: new Date(t0 + 10_000).toISOString() }).select("id").single().throwOnError();
    for (const c of [c1, c2]) {
      const p = await admin.from("products").insert({ venue_id: vid, category_id: c.data!.id, name: "P", price: 1 });
      expect(p.error).toBeNull();
    }
    const tb = await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto" }).select("token").single().throwOnError();
    token = tb.data!.token as string;
  });
  afterAll(async () => {
    if (!vid) return;
    await loudCleanup(async (step) => {
      await step(admin.from("products").delete().eq("venue_id", vid));
      await step(admin.from("categories").delete().eq("venue_id", vid));
      await step(admin.from("tables").delete().eq("venue_id", vid));
      await step(admin.from("venues").delete().eq("id", vid));
    });
  });

  it("test_AS_066_db_rejects_two_categories_with_the_same_position_in_one_venue", async () => {
    const dup = await admin.from("categories").insert({ venue_id: vid, name: "Duplikat", position: 5 });
    expect(dup.error?.code).toBe("23505");
  });
  it("test_AS_066_guest_rpc_and_panel_order_match_by_position", async () => {
    const panel = (await admin.from("categories").select("name").eq("venue_id", vid).order("position").order("created_at").order("id")).data!.map((r) => r.name);
    expect(panel).toEqual(["Z-prva", "A-druga"]);
    const anon = createClient(url!, anonKey!, opts);
    const r = await anon.rpc("get_guest_menu", { p_token: token });
    expect(r.error).toBeNull();
    const guest = (r.data.categories as { name: string }[]).map((c) => c.name);
    expect(guest).toEqual(panel);
  });
});
