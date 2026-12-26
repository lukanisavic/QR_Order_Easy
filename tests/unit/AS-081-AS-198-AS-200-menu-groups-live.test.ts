// @vitest-environment node
// F213: prava i meni gosta za grupe Piće/Hrana (živa baza; samo sopstveni test lokali, brišu se po id-u).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { registerOwner } from "@/lib/auth/register-owner";
import { createStaff } from "@/lib/auth/staff";
import { login } from "@/lib/auth/login";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;

describe.skipIf(!have)("F213 grupe menija (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts) as Client;
  const anon = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", liveOpts) as Client;
  const sfx = uniqueSuffix();
  const password = randomPassword();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  let a: { venueId: string; c: Client };
  let b: { venueId: string; c: Client };
  let staff: Client;
  let categoryId = "";
  let token = "";

  const mk = async (tag: string) => {
    const email = `test-f213-${tag}-${sfx}@example.invalid`;
    const r = await registerOwner(admin, { username: `test.f213${tag}.${sfx}`.slice(0, 30), email, password, venueName: `test-f213 ${tag} ${sfx}` });
    if (!r.ok) throw new Error(`owner ${r.error}`);
    userIds.push(r.data.userId);
    venueIds.push(r.data.venueId);
    expect((await admin.from("venues").update({ status: "active" }).eq("id", r.data.venueId)).error).toBeNull();
    const c = createClient(url!, anonKey!, liveOpts) as Client;
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { venueId: r.data.venueId, c };
  };
  const groups = async () => {
    const c = await admin.from("categories").select("menu_group").eq("id", categoryId).single();
    const v = await admin.from("venues").select("first_menu_group").eq("id", a.venueId).single();
    return { category: c.data!.menu_group as string, first: v.data!.first_menu_group as string };
  };

  beforeAll(async () => {
    a = await mk("a");
    b = await mk("b");
    const uname = `test.f213s.${sfx}`.slice(0, 30);
    const s = await createStaff(admin, { venueId: a.venueId }, { username: uname, password });
    if (!s.ok) throw new Error(s.error);
    userIds.push(s.data.userId);
    staff = createClient(url!, anonKey!, liveOpts) as Client;
    const lr = await login(admin, (cr) => staff.auth.signInWithPassword(cr), { identifier: uname, password });
    expect(lr.ok).toBe(true);
    const cat = await a.c.from("categories").insert({ venue_id: a.venueId, name: "Supe", position: 1 }).select("id").single();
    expect(cat.error).toBeNull();
    categoryId = cat.data!.id as string;
    const p = await admin.from("products").insert({ venue_id: a.venueId, category_id: categoryId, name: "Supa", price: 2 });
    expect(p.error).toBeNull();
    const t = await admin.from("tables").insert({ venue_id: a.venueId, name: "Sto 1", number: 1 }).select("token").single();
    expect(t.error).toBeNull();
    token = t.data!.token as string;
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venueIds) {
        await step(admin.from("products").delete().eq("venue_id", id));
        await step(admin.from("categories").delete().eq("venue_id", id));
        await step(admin.from("tables").delete().eq("venue_id", id));
      }
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  }, 60_000);

  it("test_AS_200_new_category_and_new_venue_start_in_drinks_and_guest_sees_that", async () => {
    expect(await groups()).toEqual({ category: "pice", first: "pice" });
    const g = await anon.rpc("get_guest_menu", { p_token: token });
    expect(g.error).toBeNull();
    expect(g.data.venue_first_menu_group).toBe("pice");
    expect(g.data.categories[0].menu_group).toBe("pice");
  });

  it("test_AS_198_AS_200_owner_sets_own_category_group_and_first_group_and_guest_menu_returns_them", async () => {
    const c = await a.c.from("categories").update({ menu_group: "hrana" }).eq("id", categoryId).select("id");
    const v = await a.c.from("venues").update({ first_menu_group: "hrana" }).eq("id", a.venueId).select("id");
    expect([c.error, v.error]).toEqual([null, null]);
    expect([c.data?.length, v.data?.length]).toEqual([1, 1]);
    const g = await anon.rpc("get_guest_menu", { p_token: token });
    expect(g.data.venue_first_menu_group).toBe("hrana");
    expect(g.data.categories[0].menu_group).toBe("hrana");
  });

  it("test_AS_199_guest_menu_keeps_every_earlier_field_next_to_the_new_ones", async () => {
    const g = await anon.rpc("get_guest_menu", { p_token: token });
    expect(Object.keys(g.data).sort()).toEqual([
      "categories", "products", "table_id", "table_is_active", "table_name", "venue_brand_color",
      "venue_first_menu_group", "venue_id", "venue_logo_url", "venue_name", "venue_status",
    ]);
    expect(Object.keys(g.data.categories[0]).sort()).toEqual(["id", "image_url", "menu_group", "name", "position"]);
    expect(Object.keys(g.data.products[0]).sort()).toEqual(["category_id", "description", "id", "is_unavailable", "name", "position", "price"]);
  });

  it("test_AS_198_database_rejects_a_group_other_than_drinks_or_food", async () => {
    const before = await groups();
    for (const value of ["ostalo", "Hrana", null]) {
      const c = await a.c.from("categories").update({ menu_group: value }).eq("id", categoryId).select("id");
      const v = await a.c.from("venues").update({ first_menu_group: value }).eq("id", a.venueId).select("id");
      expect([c.error?.code, v.error?.code]).toEqual(value === null ? ["23502", "23502"] : ["23514", "23514"]);
    }
    expect(await groups()).toEqual(before);
  });

  it("test_AS_081_staff_cannot_change_category_group_or_first_group", async () => {
    const before = await groups();
    const other = before.category === "hrana" ? "pice" : "hrana";
    // zaposleni vidi kategoriju svog lokala, pa prazan odgovor znači da ga je zaustavilo pravilo izmjene
    expect((await staff.from("categories").select("id").eq("id", categoryId)).data).toHaveLength(1);
    const c = await staff.from("categories").update({ menu_group: other }).eq("id", categoryId).select("id");
    const v = await staff.from("venues").update({ first_menu_group: other }).eq("id", a.venueId).select("id");
    expect(c.data ?? []).toEqual([]);
    expect(v.data ?? []).toEqual([]);
    expect(await groups()).toEqual(before);
  });

  it("test_AS_198_AS_200_another_venue_owner_cannot_change_the_groups", async () => {
    const before = await groups();
    const other = before.category === "hrana" ? "pice" : "hrana";
    const c = await b.c.from("categories").update({ menu_group: other }).eq("id", categoryId).select("id");
    const v = await b.c.from("venues").update({ first_menu_group: other }).eq("id", a.venueId).select("id");
    expect(c.data ?? []).toEqual([]);
    expect(v.data ?? []).toEqual([]);
    expect(await groups()).toEqual(before);
  });

  it("test_AS_198_AS_200_anonymous_visitor_cannot_write_the_groups", async () => {
    const before = await groups();
    const other = before.category === "hrana" ? "pice" : "hrana";
    const c = await anon.from("categories").update({ menu_group: other }).eq("id", categoryId);
    const v = await anon.from("venues").update({ first_menu_group: other }).eq("id", a.venueId);
    expect([c.error?.code, v.error?.code]).toEqual(["42501", "42501"]);
    expect(await groups()).toEqual(before);
  });
});
