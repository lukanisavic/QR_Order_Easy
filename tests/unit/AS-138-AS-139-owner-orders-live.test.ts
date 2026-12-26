// @vitest-environment node
// F062: živi test (prave JWT sesije, prava baza): vlasnik čita porudžbine svog lokala sa imenima ko je prihvatio i ko poslužio.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { fetchServedPage } from "@/lib/staff/history-query";
import { fetchActiveOrders } from "@/lib/staff/orders-query";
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
const TOKEN = "dev-f062-live-aaaa";

describe.skipIf(!have)("F062 vlasnik vidi ko je prihvatio i ko poslužio (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "";
  let ana: Client, boris: Client, ownerA: Client, ownerB: Client;
  let served = "", active = "";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () => admin.from("venues").insert({ name: `test-f062 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, role: "staff" | "owner", display: string | null) {
    const email = `test-f062-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f062${tag}.${sfx}`, venue_id, display_name: display });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  const rpc = (c: Client, id: string, to: string) => c.rpc("set_order_status", { p_order_id: id, p_new_status: to });

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    ana = await mkUser(A, "ana", "staff", "Ana Anić");
    boris = await mkUser(A, "bor", "staff", "Boris Borić");
    ownerA = await mkUser(A, "oa", "owner", "Vlasnik A");
    ownerB = await mkUser(B, "ob", "owner", "Vlasnik B");
    const o1 = await admin.from("orders").insert({ venue_id: A, device_token: TOKEN, table_name: "Sto 1" }).select("id").single();
    const o2 = await admin.from("orders").insert({ venue_id: A, device_token: TOKEN, table_name: "Sto 2" }).select("id").single().throwOnError();
    expect(o1.error).toBeNull();
    served = o1.data!.id;
    active = o2.data!.id;
    // Ana prihvata obje; Boris vodi prvu do „posluženo“
    expect((await rpc(ana, served, "accepted")).data).toMatchObject({ ok: true });
    expect((await rpc(ana, active, "accepted")).data).toMatchObject({ ok: true });
    for (const s of ["preparing", "ready", "served"]) expect((await rpc(boris, served, s)).data).toMatchObject({ ok: true });
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) await step(admin.from("orders").delete().eq("venue_id", v));
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_139_owner_history_has_real_accepted_by_and_served_by_of_two_different_employees", async () => {
    const page = await fetchServedPage(ownerA, A, { cutoff: new Date(Date.now() - 86_400_000).toISOString(), cursor: null });
    const o = page.orders.find((x) => x.id === served)!;
    expect(o.accepted_by_name).toBe("Ana Anić");
    expect(o.served_by_name).toBe("Boris Borić");
  });
  it("test_AS_139_owner_active_orders_have_real_accepted_by_name", async () => {
    const list = await fetchActiveOrders(ownerA, A);
    const o = list.find((x) => x.id === active)!;
    expect(o.accepted_by_name).toBe("Ana Anić");
    expect(list.find((x) => x.id === served)).toBeUndefined();
  });
  it("test_AS_139_renamed_employee_keeps_the_name_recorded_at_the_time", async () => {
    const who = await admin.from("profiles").select("id").eq("venue_id", A).eq("display_name", "Ana Anić").single();
    await admin.from("profiles").update({ display_name: "Ana Nova" }).eq("id", who.data!.id);
    const list = await fetchActiveOrders(ownerA, A);
    expect(list.find((x) => x.id === active)!.accepted_by_name).toBe("Ana Anić");
  });
  it("test_AS_138_owner_of_another_venue_sees_none_of_these_orders", async () => {
    expect(await fetchActiveOrders(ownerB, A)).toEqual([]);
    const page = await fetchServedPage(ownerB, A, { cutoff: new Date(Date.now() - 86_400_000).toISOString(), cursor: null });
    expect(page.orders).toEqual([]);
  });
  it("test_AS_138_owner_can_move_orders_like_staff_in_own_venue_only", async () => {
    expect((await rpc(ownerA, active, "preparing")).data).toMatchObject({ ok: true });
    expect((await rpc(ownerB, active, "ready")).data).toMatchObject({ ok: false });
  });
});
