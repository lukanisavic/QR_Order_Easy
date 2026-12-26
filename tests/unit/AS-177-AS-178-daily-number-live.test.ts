// @vitest-environment node
// F096: živi test dnevnog broja porudžbine (AS-177) i oblika „#N“ (AS-178).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = liveOpts;

describe.skipIf(!have)("F096 dnevni broj porudžbine (živa baza)", () => {
  let admin: Client;
  let anon: Client;
  const sfx = uniqueSuffix();
  const venues: string[] = [];
  const users: string[] = [];
  type V = { vid: string; tok: string; tableId: string; product: string };
  let a: V, b: V;

  const mkVenue = async (label: string): Promise<V> => {
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    const vid = (await admin.from("venues").insert({ name: `test-f096 ${label} ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id as string;
    venues.push(vid);
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    const product = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single().throwOnError()).data!.id as string;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id, token").single().throwOnError()).data!;
    return { vid, tok: t.token as string, tableId: t.id as string, product };
  };
  const submit = (v: V, device: string, key?: string) =>
    anon.rpc("submit_order", {
      p_table_token: v.tok,
      p_device_token: device,
      p_items: [{ product_id: v.product, quantity: 1 }],
      p_idempotency_key: key ?? null,
    });
  /** Upis kroz admin klijent sa tačnim trenutkom nastanka (ne čeka se sat). */
  const insertAt = async (v: V, iso: string) => {
    const r = await admin.from("orders").insert({ venue_id: v.vid, table_id: v.tableId, device_token: "dev-f096-clock", created_at: iso }).select("daily_number, order_day").single();
    expect(r.error).toBeNull();
    return r.data as { daily_number: number; order_day: string };
  };
  const mkUser = async (role: "owner" | "staff", vid: string) => {
    const email = `test-f096-${role}-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (c.error) throw c.error;
    users.push(c.data.user!.id);
    await admin.from("profiles").insert({ id: c.data.user!.id, role, username: `test.f096${role}.${sfx}`.slice(0, 30), venue_id: vid, display_name: role });
    const cl = createClient(url!, anonKey!, opts) as Client;
    const s = await cl.auth.signInWithPassword({ email, password: PASSWORD });
    expect(s.error).toBeNull();
    return cl;
  };

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    a = await mkVenue("A");
    b = await mkVenue("B");
  });
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const vid of venues) {
        await step(admin.from("orders").delete().eq("venue_id", vid));
        await step(admin.from("products").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("categories").delete().eq("venue_id", vid));
      }
      for (const id of users) await step(admin.from("profiles").delete().eq("id", id));
      for (const id of users) await step(admin.auth.admin.deleteUser(id));
      for (const vid of venues) await step(admin.from("venues").delete().eq("id", vid));
    });
  });

  it("test_AS_177_two_venues_same_day_each_start_from_1", async () => {
    const a1 = (await submit(a, "dev-f096-a-0001")).data;
    const b1 = (await submit(b, "dev-f096-b-0001")).data;
    const a2 = (await submit(a, "dev-f096-a-0002")).data;
    expect([a1.daily_number, a2.daily_number]).toEqual([1, 2]);
    expect(b1.daily_number).toBe(1);
  });

  it("test_AS_177_ten_parallel_submissions_get_1_to_10_without_duplicates_or_gaps", async () => {
    const v = await mkVenue("P");
    const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => submit(v, `dev-f096-p-${String(i).padStart(4, "0")}`)));
    const nums = rs.map((r) => r.data.daily_number as number).sort((x, y) => x - y);
    expect(rs.every((r) => r.data.ok === true)).toBe(true);
    expect(nums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("test_AS_177_repeated_submit_with_same_key_returns_same_number_and_does_not_burn_one", async () => {
    const v = await mkVenue("K");
    const first = (await submit(v, "dev-f096-k-0001", "key-f096-0001")).data;
    const again = (await submit(v, "dev-f096-k-0001", "key-f096-0001")).data;
    const next = (await submit(v, "dev-f096-k-0002", "key-f096-0002")).data;
    expect(first.daily_number).toBe(1);
    expect(again.daily_number).toBe(1);
    expect(again.id).toBe(first.id);
    expect(next.daily_number).toBe(2);
  });

  it("test_AS_177_number_restarts_at_1_after_local_midnight_winter_time", async () => {
    const v = await mkVenue("W");
    // 15.1.2027: CET = UTC+1; 22:59Z = 23:59 lokalno, 23:01Z = 00:01 sljedeći dan
    const x = await insertAt(v, "2027-01-15T22:59:00Z");
    const y = await insertAt(v, "2027-01-15T23:01:00Z");
    const z = await insertAt(v, "2027-01-15T23:02:00Z");
    expect(x).toMatchObject({ daily_number: 1, order_day: "2027-01-15" });
    expect(y).toMatchObject({ daily_number: 1, order_day: "2027-01-16" });
    expect(z).toMatchObject({ daily_number: 2, order_day: "2027-01-16" });
  });

  it("test_AS_177_number_restarts_at_1_after_local_midnight_summer_time", async () => {
    const v = await mkVenue("S");
    // 15.7.2027: CEST = UTC+2; 21:59Z = 23:59 lokalno, 22:01Z = 00:01 sljedeći dan
    const x = await insertAt(v, "2027-07-15T21:59:00Z");
    const y = await insertAt(v, "2027-07-15T22:01:00Z");
    expect(x).toMatchObject({ daily_number: 1, order_day: "2027-07-15" });
    expect(y).toMatchObject({ daily_number: 1, order_day: "2027-07-16" });
  });

  it("test_AS_177_number_restarts_correctly_on_dst_change_days", async () => {
    const v = await mkVenue("D");
    // proljeće: 28.3.2027 u 01:00Z sat skače 02:00 -> 03:00 (dan traje 23 h)
    const s1 = await insertAt(v, "2027-03-27T22:59:00Z"); // 23:59 27.3. (CET)
    const s2 = await insertAt(v, "2027-03-27T23:01:00Z"); // 00:01 28.3. (CET)
    const s3 = await insertAt(v, "2027-03-28T21:59:00Z"); // 23:59 28.3. (CEST)
    const s4 = await insertAt(v, "2027-03-28T22:01:00Z"); // 00:01 29.3. (CEST)
    expect([s1.order_day, s1.daily_number]).toEqual(["2027-03-27", 1]);
    expect([s2.order_day, s2.daily_number]).toEqual(["2027-03-28", 1]);
    expect([s3.order_day, s3.daily_number]).toEqual(["2027-03-28", 2]);
    expect([s4.order_day, s4.daily_number]).toEqual(["2027-03-29", 1]);
    // jesen: 31.10.2027 u 01:00Z sat se vraća 03:00 -> 02:00 (dan traje 25 h)
    const w1 = await insertAt(v, "2027-10-30T21:59:00Z"); // 23:59 30.10. (CEST)
    const w2 = await insertAt(v, "2027-10-30T22:01:00Z"); // 00:01 31.10. (CEST)
    const w3 = await insertAt(v, "2027-10-31T22:59:00Z"); // 23:59 31.10. (CET)
    const w4 = await insertAt(v, "2027-10-31T23:01:00Z"); // 00:01 1.11. (CET)
    expect([w1.order_day, w1.daily_number]).toEqual(["2027-10-30", 1]);
    expect([w2.order_day, w2.daily_number]).toEqual(["2027-10-31", 1]);
    expect([w3.order_day, w3.daily_number]).toEqual(["2027-10-31", 2]);
    expect([w4.order_day, w4.daily_number]).toEqual(["2027-11-01", 1]);
  });

  it("test_AS_177_staff_and_owner_cannot_change_the_number_or_day", async () => {
    const v = await mkVenue("G");
    const o = (await submit(v, "dev-f096-g-0001")).data;
    for (const role of ["staff", "owner"] as const) {
      const cl = await mkUser(role, v.vid);
      const num = await cl.from("orders").update({ daily_number: 99 }).eq("id", o.id).select("id");
      const day = await cl.from("orders").update({ order_day: "2020-01-01" }).eq("id", o.id).select("id");
      expect(num.error ?? num.data?.length === 0).toBeTruthy();
      expect(day.error ?? day.data?.length === 0).toBeTruthy();
    }
    const row = (await admin.from("orders").select("daily_number, order_day").eq("id", o.id).single()).data!;
    expect(row.daily_number).toBe(1);
    expect(row.order_day).not.toBe("2020-01-01");
  });

  it("test_AS_178_guest_orders_rpc_returns_the_same_number_as_staff_sees", async () => {
    const v = await mkVenue("H");
    const o = (await submit(v, "dev-f096-h-0001")).data;
    const mine = (await anon.rpc("get_device_orders", { p_table_token: v.tok, p_device_token: "dev-f096-h-0001" })).data as { id: string; daily_number: number }[];
    const row = (await admin.from("orders").select("daily_number").eq("id", o.id).single()).data!;
    expect(mine.find((m) => m.id === o.id)?.daily_number).toBe(row.daily_number);
    expect(o.daily_number).toBe(row.daily_number);
  });
});
