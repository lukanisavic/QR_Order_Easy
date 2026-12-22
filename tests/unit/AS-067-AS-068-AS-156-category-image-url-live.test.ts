// @vitest-environment node
// F173: živi test — vlasnik ne može direktnim PostgREST update-om upisati proizvoljan URL slike kategorije.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { registerOwner } from "@/lib/auth/register-owner";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { GALLERY, galleryUrl } from "@/lib/menu/gallery";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const UUID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe.skipIf(!have)("F173 URL slike kategorije (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts) as Client;
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  const mk = async (tag: string) => {
    const email = `test-f173-${tag}-${sfx}@example.invalid`;
    const r = await registerOwner(admin, { username: `test.f173${tag}.${sfx}`.slice(0, 30), email, password: "Lozinka-123", venueName: `test-f173 ${tag} ${sfx}` });
    if (!r.ok) throw new Error(`owner ${r.error}`);
    userIds.push(r.data.userId);
    venueIds.push(r.data.venueId);
    expect((await admin.from("venues").update({ status: "active" }).eq("id", r.data.venueId)).error).toBeNull();
    const c = createClient(url!, anonKey!, liveOpts) as Client;
    expect((await c.auth.signInWithPassword({ email, password: "Lozinka-123" })).error).toBeNull();
    const cat = await c.from("categories").insert({ venue_id: r.data.venueId, name: `test-f173 ${tag}`, position: 1 }).select("id").single();
    expect(cat.error).toBeNull();
    return { venueId: r.data.venueId, c, catId: cat.data!.id as string };
  };

  afterAll(async () => {
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
    for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
  }, 60_000);

  it("test_AS_067_AS_068_AS_156_owner_cannot_write_arbitrary_category_image_url_directly_only_own_path_accepted", async () => {
    const a = await mk("a");
    const b = await mk("b");
    const pub = (p: string) => a.c.storage.from(IMAGE_BUCKET).getPublicUrl(p).data.publicUrl;
    const bad = [
      // FU-5: strani host sa tačnom putanjom vlastite kategorije, i pun javni URL vlastitog Storage-a
      `https://evil.example/storage/v1/object/public/venue-images/${a.venueId}/categories/${a.catId}-${UUID}.png`,
      pub(`${a.venueId}/categories/${a.catId}-${UUID}.png`),
      `/${a.venueId}/categories/${a.catId}-${UUID}.png`,
      `${a.venueId}/categories/../${a.catId}-${UUID}.png`,
      "https://evil.example/x.png",
      "javascript:alert(1)",
      "data:image/png;base64,AAAA",
      "/galerija/../../etc/passwd.webp",
      "/galerija/nepostojeca.webp",
      pub(`${a.venueId}/categories/${a.catId}-${UUID}.png`).replace("venue-images", "other-bucket"),
      `${b.venueId}/categories/${a.catId}-${UUID}.png`, // tuđi lokal
      `${a.venueId}/categories/${b.catId}-${UUID}.png`, // tuđa kategorija
      `${a.venueId}/logo/${UUID}.png`, // pogrešan folder
    ];
    for (const u of bad) {
      const r = await a.c.from("categories").update({ image_url: u }).eq("id", a.catId).select("id");
      expect(r.error, u).not.toBeNull();
    }
    const cur = async () => (await admin.from("categories").select("image_url").eq("id", a.catId).single()).data!.image_url;
    expect(await cur()).toBeNull();
    const own = `${a.venueId}/categories/${a.catId}-${UUID}.webp`;
    expect((await a.c.from("categories").update({ image_url: own }).eq("id", a.catId).select("id")).error).toBeNull();
    expect(await cur()).toBe(own);
    for (const g of GALLERY) {
      expect((await a.c.from("categories").update({ image_url: galleryUrl(g) }).eq("id", a.catId).select("id")).error, g.key).toBeNull();
    }
    expect((await a.c.from("categories").update({ image_url: null }).eq("id", a.catId).select("id")).error).toBeNull();
    expect(await cur()).toBeNull();
  }, 120_000);
});
