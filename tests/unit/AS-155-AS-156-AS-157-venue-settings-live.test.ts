// @vitest-environment node
// F065: živi test podešavanja lokala (prave sesije; test podaci sa prefiksom test).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { registerOwner } from "@/lib/auth/register-owner";
import { createStaff } from "@/lib/auth/staff";
import { login } from "@/lib/auth/login";
import { storedImagePath } from "@/lib/storage/stored-image";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { confirmVenueLogo, removeVenueLogo, updateVenueSettings, type LogoDeps } from "@/lib/venue/settings";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();
const STAFF_PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

describe.skipIf(!have)("F065 podešavanja lokala (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts) as Client;
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  const mk = async (tag: string) => {
    const email = `test-f65-${tag}-${sfx}@example.invalid`;
    const r = await registerOwner(admin, { username: `test.f65${tag}.${sfx}`.slice(0, 30), email, password: PASSWORD, venueName: `test-f65 ${tag} ${sfx}` });
    if (!r.ok) throw new Error(`owner ${r.error}`);
    userIds.push(r.data.userId);
    venueIds.push(r.data.venueId);
    expect((await admin.from("venues").update({ status: "active" }).eq("id", r.data.venueId)).error).toBeNull();
    const c = createClient(url!, anonKey!, liveOpts) as Client;
    expect((await c.auth.signInWithPassword({ email, password: PASSWORD })).error).toBeNull();
    return { venueId: r.data.venueId, c };
  };
  const settingsDeps = (c: Client, venueId: string) => ({
    actor: async () => ({ venueId }),
    update: async (id: string, row: { name: string; brand_color: string | null }) => {
      const r = await c.from("venues").update(row).eq("id", id).select("id");
      return { data: r.data, error: r.error };
    },
  });
  const logoDeps = (c: Client, venueId: string): LogoDeps => ({
    actor: async () => ({ venueId }),
    download: async (p) => {
      const r = await c.storage.from(IMAGE_BUCKET).download(p);
      return r.error || !r.data ? null : new Uint8Array(await r.data.arrayBuffer());
    },
    publicUrl: (p) => c.storage.from(IMAGE_BUCKET).getPublicUrl(p).data.publicUrl,
    currentUrl: async (id) => (await c.from("venues").select("logo_url").eq("id", id).maybeSingle()).data?.logo_url ?? null,
    setLogoUrl: async (id, u) => {
      const r = await c.from("venues").update({ logo_url: u }).eq("id", id).select("id");
      return { data: r.data, error: r.error };
    },
    removeObject: async (p) => void (await c.storage.from(IMAGE_BUCKET).remove([p])),
    pathFromUrl: storedImagePath,
  });
  const row = async (id: string) => (await admin.from("venues").select("name, logo_url, brand_color").eq("id", id).single()).data!;

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        const l = await step(admin.storage.from(IMAGE_BUCKET).list(`${v}/logo`));
        if (l.data?.length) await step(admin.storage.from(IMAGE_BUCKET).remove(l.data.map((o) => `${v}/logo/${o.name}`)));
      }
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  }, 60_000);

  it("test_AS_155_AS_157_owner_changes_own_name_and_colour_other_venue_untouched_guest_sees_colour", async () => {
    const a = await mk("a");
    const b = await mk("b");
    const before = await row(b.venueId);
    expect(await updateVenueSettings(settingsDeps(a.c, a.venueId), { name: `test-f65 novi ${sfx}`, brandColor: "#1E3A8A" })).toEqual({ ok: true });
    expect(await row(a.venueId)).toMatchObject({ name: `test-f65 novi ${sfx}`, brand_color: "#1e3a8a" });
    expect(await row(b.venueId)).toEqual(before);
    // meni gosta (anon RPC) vraća novu boju
    const t = await admin.from("tables").insert({ venue_id: a.venueId, name: "Sto 1", number: 1 }).select("token").single();
    expect(t.error).toBeNull();
    const anon = createClient(url!, anonKey!, liveOpts) as Client;
    const g = await anon.rpc("get_guest_menu", { p_token: t.data!.token });
    expect(JSON.stringify(g.data)).toContain("#1e3a8a");
    await admin.from("tables").delete().eq("venue_id", a.venueId);
    // brisanje boje vraća podrazumijevanu
    expect(await updateVenueSettings(settingsDeps(a.c, a.venueId), { name: `test-f65 novi ${sfx}`, brandColor: "" })).toEqual({ ok: true });
    expect((await row(a.venueId)).brand_color).toBeNull();
  }, 90_000);

  it("test_AS_155_database_blocks_changing_other_venue_and_staff_changing_own_venue", async () => {
    const a = await mk("c");
    const b = await mk("d");
    const x = await a.c.from("venues").update({ name: "preuzeto" }).eq("id", b.venueId).select("id");
    expect(x.data ?? []).toEqual([]);
    expect((await row(b.venueId)).name).toBe(`test-f65 d ${sfx}`);
    const uname = `test.f65s.${sfx}`.slice(0, 30);
    const s = await createStaff(admin, { venueId: a.venueId }, { username: uname, password: STAFF_PASSWORD });
    if (!s.ok) throw new Error(s.error);
    userIds.push(s.data.userId);
    const sc = createClient(url!, anonKey!, liveOpts) as Client;
    const lr = await login(admin, (cr) => sc.auth.signInWithPassword(cr), { identifier: uname, password: STAFF_PASSWORD });
    expect(lr.ok).toBe(true);
    const y = await sc.from("venues").update({ name: "osoblje" }).eq("id", a.venueId).select("id");
    expect(y.data ?? []).toEqual([]);
    expect((await row(a.venueId)).name).toBe(`test-f65 c ${sfx}`);
  }, 90_000);

  it("test_AS_156_owner_uploads_logo_replaces_and_removes_it_and_cannot_write_to_other_folder", async () => {
    const a = await mk("e");
    const b = await mk("f");
    const up = async (venueId: string, id: string) => a.c.storage.from(IMAGE_BUCKET).upload(`${venueId}/logo/${id}.png`, PNG, { contentType: "image/png" });
    const id1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const id2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    expect((await up(a.venueId, id1)).error).toBeNull();
    const d = logoDeps(a.c, a.venueId);
    const r1 = await confirmVenueLogo(d, `${a.venueId}/logo/${id1}.png`);
    expect(r1.ok).toBe(true);
    expect((await row(a.venueId)).logo_url).toBe(`${a.venueId}/logo/${id1}.png`);
    expect((await up(a.venueId, id2)).error).toBeNull();
    expect((await confirmVenueLogo(d, `${a.venueId}/logo/${id2}.png`)).ok).toBe(true);
    const names = async () => ((await admin.storage.from(IMAGE_BUCKET).list(`${a.venueId}/logo`)).data ?? []).map((o) => o.name);
    expect(await names()).toEqual([`${id2}.png`]);
    // tuđi folder: storage politika odbija
    expect((await up(b.venueId, id1)).error).not.toBeNull();
    // lažna slika (tekst sa .png) se odbija i briše
    await a.c.storage.from(IMAGE_BUCKET).upload(`${a.venueId}/logo/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png`, Buffer.from("<svg/>"), { contentType: "image/png" });
    expect(await confirmVenueLogo(d, `${a.venueId}/logo/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png`)).toEqual({ ok: false, error: "imageBadType" });
    expect(await names()).toEqual([`${id2}.png`]);
    expect((await row(b.venueId)).logo_url).toBeNull();
    expect(await removeVenueLogo(d)).toEqual({ ok: true, url: null });
    expect((await row(a.venueId)).logo_url).toBeNull();
    expect(await names()).toEqual([]);
  }, 90_000);
  it("test_AS_156_owner_cannot_write_arbitrary_logo_url_directly_but_own_storage_path_is_accepted", async () => {
    const a = await mk("g");
    const b = await mk("h");
    const bad = [
      "https://evil.example/x.png",
      `https://evil.example/storage/v1/object/public/other-bucket/${a.venueId}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`,
      "javascript:alert(1)",
      // FU-5: URL na stranom hostu sa tačnom putanjom vlastitog loga mora biti odbijen
      `https://evil.example/storage/v1/object/public/venue-images/${a.venueId}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`,
      a.c.storage.from(IMAGE_BUCKET).getPublicUrl(`${a.venueId}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`).data.publicUrl,
      `/${a.venueId}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`,
      `${a.venueId}/logo/../x.png`,
    ];
    for (const u of bad) {
      const r = await a.c.from("venues").update({ logo_url: u }).eq("id", a.venueId).select("id");
      expect(r.error, u).not.toBeNull();
    }
    // tuđi lokal u putanji se odbija
    const other = `${b.venueId}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`;
    expect((await a.c.from("venues").update({ logo_url: other }).eq("id", a.venueId).select("id")).error).not.toBeNull();
    expect((await row(a.venueId)).logo_url).toBeNull();
    // sopstvena putanja i null prolaze
    const own = `${a.venueId}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp`;
    expect((await a.c.from("venues").update({ logo_url: own }).eq("id", a.venueId).select("id")).error).toBeNull();
    expect((await row(a.venueId)).logo_url).toBe(own);
    expect((await a.c.from("venues").update({ logo_url: null }).eq("id", a.venueId).select("id")).error).toBeNull();
    expect((await row(a.venueId)).logo_url).toBeNull();
  }, 90_000);
});
