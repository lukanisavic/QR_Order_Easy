// @vitest-environment node
// F061: živi test prava zaposlenog nad proizvodima (prave JWT sesije; baza je izvor istine).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { fetchStaffMenu } from "@/lib/staff/products-query";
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
const opts = liveOpts;

describe.skipIf(!have)("F061 prava zaposlenog nad proizvodima (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", catA = "", catA2 = "", pid = "", pidB = "";
  let staffA: Client, staffB: Client, owner: Client;

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () => admin.from("venues").insert({ name: `F061 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, role: "staff" | "owner") {
    const email = `test-f061-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f061${tag}.${sfx}`, venue_id, display_name: tag });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  const row = async (id: string) => (await admin.from("products").select("*").eq("id", id).single()).data!;

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    staffA = await mkUser(A, "sa", "staff");
    staffB = await mkUser(B, "sb", "staff");
    owner = await mkUser(A, "oa", "owner");
    catA = (await admin.from("categories").insert({ venue_id: A, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    catA2 = (await admin.from("categories").insert({ venue_id: A, name: "Hrana" }).select("id").single().throwOnError()).data!.id;
    const catB = (await admin.from("categories").insert({ venue_id: B, name: "Tuđa" }).select("id").single().throwOnError()).data!.id;
    pid = (await admin.from("products").insert({ venue_id: A, category_id: catA, name: "Sok", description: "opis", price: 2.5, position: 3 }).select("id").single().throwOnError()).data!.id;
    await admin.from("products").insert({ venue_id: A, category_id: catA, name: "Skriven", price: 1, is_hidden: true }).throwOnError();
    pidB = (await admin.from("products").insert({ venue_id: B, category_id: catB, name: "Tuđi", price: 1 }).select("id").single().throwOnError()).data!.id;
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        await step(admin.from("products").delete().eq("venue_id", v));
        await step(admin.from("categories").delete().eq("venue_id", v));
      }
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_079_staff_marks_product_unavailable_and_AS_080_puts_it_back", async () => {
    const off = await staffA.from("products").update({ is_unavailable: true }).eq("id", pid).eq("venue_id", A).select("id");
    expect(off.error).toBeNull();
    expect(off.data).toHaveLength(1);
    expect((await row(pid)).is_unavailable).toBe(true);
    const on = await staffA.from("products").update({ is_unavailable: false }).eq("id", pid).eq("venue_id", A).select("id");
    expect(on.data).toHaveLength(1);
    expect((await row(pid)).is_unavailable).toBe(false);
  });

  it("test_AS_079_staff_menu_read_lists_own_venue_visible_products_only", async () => {
    const m = await fetchStaffMenu(staffA, A);
    expect(m.products.map((p) => p.name)).toEqual(["Sok"]);
    expect(m.categories.map((c) => c.name).sort()).toEqual(["Hrana", "Pića"]);
  });

  const forbidden: [string, Record<string, unknown>][] = [
    ["name", { name: "Preimenovan" }],
    ["price", { price: 99 }],
    ["category_id", { category_id: "__cat2__" }],
    ["description", { description: "novi opis" }],
    ["is_hidden", { is_hidden: true }],
    ["position", { position: 77 }],
    ["venue_id", { venue_id: "__B__" }],
  ];
  for (const [field, patch] of forbidden) {
    it(`test_AS_081_staff_cannot_change_${field}_even_with_direct_database_call`, async () => {
      const before = await row(pid);
      const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === "__cat2__" ? catA2 : v === "__B__" ? B : v]));
      const r = await staffA.from("products").update(body).eq("id", pid).select("id");
      expect(r.error !== null || (r.data ?? []).length === 0).toBe(true);
      expect(await row(pid)).toEqual(before);
    });
  }

  it("test_AS_081_staff_cannot_change_forbidden_field_together_with_is_unavailable", async () => {
    const before = await row(pid);
    const r = await staffA.from("products").update({ is_unavailable: true, price: 0.01 }).eq("id", pid).select("id");
    expect(r.error !== null || (r.data ?? []).length === 0).toBe(true);
    expect(await row(pid)).toEqual(before);
  });

  it("test_AS_081_staff_cannot_delete_or_insert_product", async () => {
    const del = await staffA.from("products").delete().eq("id", pid).select("id");
    expect((del.data ?? []).length).toBe(0);
    expect(await row(pid)).toBeTruthy();
    const ins = await staffA.from("products").insert({ venue_id: A, category_id: catA, name: "Novi", price: 1 }).select("id");
    expect(ins.error).not.toBeNull();
    const cnt = await admin.from("products").select("id").eq("venue_id", A).eq("name", "Novi");
    expect(cnt.data).toHaveLength(0);
  });

  it("test_AS_081_other_venue_staff_cannot_touch_product_and_own_product_is_unaffected", async () => {
    const r = await staffB.from("products").update({ is_unavailable: true }).eq("id", pid).select("id");
    expect((r.data ?? []).length).toBe(0);
    expect((await row(pid)).is_unavailable).toBe(false);
    const own = await staffA.from("products").update({ is_unavailable: true }).eq("id", pidB).select("id");
    expect((own.data ?? []).length).toBe(0);
    expect((await row(pidB)).is_unavailable).toBe(false);
  });

  it("test_AS_081_owner_is_still_allowed_to_edit_price_so_restriction_is_role_specific", async () => {
    const r = await owner.from("products").update({ price: 3 }).eq("id", pid).select("id");
    expect(r.error).toBeNull();
    expect(r.data).toHaveLength(1);
    expect(Number((await row(pid)).price)).toBe(3);
  });
});
