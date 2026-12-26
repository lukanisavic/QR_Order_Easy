// @vitest-environment node
// F031 (nalaz orkestratora): storage politike venue_images_* gledaju status lokala (private.venue_is_live()).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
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
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
type Status = "pending" | "trial" | "active" | "disabled" | "rejected";

describe.skipIf(!have)("F031 storage venue_is_live (živa baza, prefiks test-)", () => {
  let admin: Client;
  let owner: Client;
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let V = "";
  let other = "";
  const seeded = () => `${V}/categories/seed.png`;
  const setStatus = async (s: Status) => expect((await admin.from("venues").update({ status: s }).eq("id", V)).error).toBeNull();
  const adminHas = async (p: string) => {
    const folder = p.slice(0, p.lastIndexOf("/"));
    const l = await admin.storage.from("venue-images").list(folder);
    return (l.data ?? []).some((o) => o.name === p.slice(p.lastIndexOf("/") + 1));
  };

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts) as Client;
    const mk = async (n: string) => {
      const v = await admin.from("venues").insert({ name: `test-f031 ${n} ${suffix}`, status: "active" }).select().single();
      if (v.error || !v.data) throw v.error;
      venueIds.push(v.data.id);
      return v.data.id as string;
    };
    V = await mk("a");
    other = await mk("b");
    const email = `test-f031-o-${suffix}@example.invalid`;
    const password = randomPassword();
    const c = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (c.error || !c.data.user) throw c.error;
    userIds.push(c.data.user.id);
    const ins = await admin.from("profiles").insert({ id: c.data.user.id, role: "owner", username: `test.f031.${suffix}`.slice(0, 30), venue_id: V, display_name: "o" });
    expect(ins.error).toBeNull();
    owner = createClient(url!, anonKey!, opts) as Client;
    expect((await owner.auth.signInWithPassword({ email, password })).error).toBeNull();
    expect((await admin.storage.from("venue-images").upload(seeded(), PNG, { contentType: "image/png" })).error).toBeNull();
  }, 90000);

  afterAll(async () => {
    if (!admin) return;
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        const l = await step(admin.storage.from("venue-images").list(`${v}/categories`));
        if (l.data?.length) await step(admin.storage.from("venue-images").remove(l.data.map((o) => `${v}/categories/${o.name}`)));
      }
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  for (const s of ["active", "trial"] as const) {
    it(`test_AS_068_owner_of_${s}_venue_can_upload_update_list_and_delete_own_folder`, async () => {
      await setStatus(s);
      const p = `${V}/categories/own-${s}.png`;
      const b = owner.storage.from("venue-images");
      expect((await b.upload(p, PNG, { contentType: "image/png" })).error).toBeNull();
      expect((await b.upload(p, PNG, { contentType: "image/png", upsert: true })).error).toBeNull();
      expect(((await b.list(`${V}/categories`)).data ?? []).length).toBeGreaterThan(0);
      expect((await b.remove([p])).error).toBeNull();
      expect(await adminHas(p)).toBe(false);
    });
  }

  for (const s of ["pending", "disabled", "rejected"] as const) {
    it(`test_AS_068_owner_of_${s}_venue_cannot_upload_update_list_or_delete`, async () => {
      await setStatus(s);
      const b = owner.storage.from("venue-images");
      const up = await b.upload(`${V}/categories/blocked-${s}.png`, PNG, { contentType: "image/png" });
      expect(up.error, "upload").not.toBeNull();
      expect(await adminHas(`${V}/categories/blocked-${s}.png`)).toBe(false);
      const upd = await b.upload(seeded(), Buffer.from("changed"), { contentType: "image/png", upsert: true });
      expect(upd.error, "update").not.toBeNull();
      expect((await b.list(`${V}/categories`)).data ?? []).toHaveLength(0);
      await b.remove([seeded()]);
      expect(await adminHas(seeded()), "delete").toBe(true);
    });
  }

  it("test_AS_068_owner_never_writes_into_another_venues_folder_and_other_venue_is_unaffected", async () => {
    await setStatus("active");
    const r = await owner.storage.from("venue-images").upload(`${other}/categories/x.png`, PNG, { contentType: "image/png" });
    expect(r.error).not.toBeNull();
    expect(await adminHas(`${other}/categories/x.png`)).toBe(false);
    const ve = await admin.from("venues").select("status").eq("id", other).single();
    expect(ve.data!.status).toBe("active");
  });
});
