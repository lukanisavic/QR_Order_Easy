// @vitest-environment node
// F084: živi test protiv Supabase: superadmin vidi listu (najnovije prvo, po stranicama), označava pročitano i briše;
// anon/vlasnik ne mogu; sadržaj poruke se ne može mijenjati. Test redovi: e-mail test-f084-<sufiks>@example.invalid.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { CONTACT_COLUMNS, pageRange } from "@/lib/admin/contact-messages";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;

describe.skipIf(!have)("F084 kontakt poruke u panelu (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts) as Client;
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  const msgIds: string[] = [];
  let superadmin: Client;
  let owner: Client;
  let staff: Client;
  let anon: Client;

  async function signedIn(role: "superadmin" | "owner" | "staff", venueId: string | null): Promise<Client> {
    const email = `test-f084-${role}-${sfx}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(async () => {
      const r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (r.error || !r.data.user) throw r.error;
      return r.data.user;
    });
    userIds.push(u.id);
    const ins = await admin.from("profiles").insert({ id: u.id, role, username: `f084.${role}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: role });
    expect(ins.error).toBeNull();
    const c = createClient(url ?? "", anonKey ?? "", liveOpts) as Client;
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  async function seed(tag: string, createdAt: string): Promise<string> {
    const r = await admin
      .from("contact_messages")
      .insert({ name: `test-f084 ${tag} ${sfx}`, email: `test-f084-${tag}-${sfx}@example.invalid`, message: `Poruka ${tag}`, created_at: createdAt })
      .select("id")
      .single();
    expect(r.error).toBeNull();
    msgIds.push(r.data?.id as string);
    return r.data?.id as string;
  }

  beforeAll(async () => {
    anon = createClient(url ?? "", anonKey ?? "", liveOpts) as Client;
    const v = await retryNet(async () => {
      const r = await admin.from("venues").insert({ name: `test-f084 ${sfx}`, status: "active" }).select("id").single();
      if (r.error || !r.data) throw r.error;
      return r.data;
    });
    venueIds.push(v.id as string);
    superadmin = await signedIn("superadmin", null);
    owner = await signedIn("owner", v.id as string);
    staff = await signedIn("staff", v.id as string);
  }, 60_000);

  afterAll(async () => {
    const failures: string[] = [];
    const note = (what: string, error: { message: string } | null) => {
      if (error) failures.push(`${what}: ${error.message}`);
    };
    for (const id of msgIds) note("contact_messages", (await admin.from("contact_messages").delete().eq("id", id)).error);
    for (const id of userIds) note("profiles", (await admin.from("profiles").delete().eq("id", id)).error);
    for (const id of userIds) note("auth user", (await admin.auth.admin.deleteUser(id)).error);
    for (const id of venueIds) note("venues", (await admin.from("venues").delete().eq("id", id)).error);
    if (failures.length > 0) throw new Error(`cleanup nije uspio: ${failures.join("; ")}`);
  }, 60_000);

  it("test_AS_055_superadmin_lists_received_messages_newest_first_in_pages", async () => {
    // datumi u budućnosti (2099) da su ovi redovi na vrhu liste bez obzira na ostale poruke u bazi
    const a = await seed("a", "2099-01-01T10:00:00Z");
    const b = await seed("b", "2099-01-02T10:00:00Z");
    const c = await seed("c", "2099-01-03T10:00:00Z");
    const { from, to } = pageRange(1);
    const page = await superadmin.from("contact_messages").select(CONTACT_COLUMNS, { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
    expect(page.error).toBeNull();
    expect((page.data ?? []).slice(0, 3).map((r: { id: string }) => r.id)).toEqual([c, b, a]);
    expect(page.count).toBeGreaterThanOrEqual(3);
    expect((page.data ?? [])[0].read_at).toBeNull();
    // stranica 2 se dohvata odvojenim opsegom (nema tihog presijecanja na 1000 redova)
    const small = await superadmin.from("contact_messages").select("id").order("created_at", { ascending: false }).order("id", { ascending: false }).range(1, 1);
    expect(small.data).toEqual([{ id: b }]);
  });

  it("test_AS_055_superadmin_marks_read_and_unread_and_only_that_row_changes", async () => {
    const id = await seed("r", "2099-02-01T10:00:00Z");
    const other = await seed("r2", "2099-02-02T10:00:00Z");
    const now = new Date().toISOString();
    const up = await superadmin.from("contact_messages").update({ read_at: now }).eq("id", id).select("id,read_at");
    expect(up.error).toBeNull();
    expect(up.data).toHaveLength(1);
    expect((await admin.from("contact_messages").select("read_at").eq("id", other).single()).data?.read_at).toBeNull();
    expect((await superadmin.from("contact_messages").update({ read_at: null }).eq("id", id).select("id")).data).toHaveLength(1);
    expect((await admin.from("contact_messages").select("read_at").eq("id", id).single()).data?.read_at).toBeNull();
  });

  it("test_AS_055_superadmin_deletes_one_message", async () => {
    const id = await seed("d", "2099-03-01T10:00:00Z");
    const keep = await seed("d2", "2099-03-02T10:00:00Z");
    const del = await superadmin.from("contact_messages").delete().eq("id", id).select("id");
    expect(del.error).toBeNull();
    expect(del.data).toEqual([{ id }]);
    expect((await admin.from("contact_messages").select("id").in("id", [id, keep])).data).toEqual([{ id: keep }]);
  });

  it("test_AS_055_failure_superadmin_cannot_change_message_content", async () => {
    const id = await seed("x", "2099-04-01T10:00:00Z");
    expect((await superadmin.from("contact_messages").update({ message: "izmijenjeno" }).eq("id", id)).error).not.toBeNull();
    expect((await superadmin.from("contact_messages").update({ name: "izmijenjeno" }).eq("id", id)).error).not.toBeNull();
    expect((await admin.from("contact_messages").select("message").eq("id", id).single()).data?.message).toBe("Poruka x");
  });

  it("test_AS_055_failure_anon_owner_and_staff_cannot_list_mark_or_delete", async () => {
    const id = await seed("o", "2099-05-01T10:00:00Z");
    for (const who of [anon, owner, staff]) {
      expect((await who.from("contact_messages").select("id").eq("id", id)).data ?? []).toHaveLength(0);
      const up = await who.from("contact_messages").update({ read_at: new Date().toISOString() }).eq("id", id).select("id");
      expect(up.data ?? []).toHaveLength(0);
      const del = await who.from("contact_messages").delete().eq("id", id).select("id");
      expect(del.data ?? []).toHaveLength(0);
    }
    const row = await admin.from("contact_messages").select("id,read_at").eq("id", id).single();
    expect(row.data).toEqual({ id, read_at: null });
  });

  it("test_AS_055_side_effect_other_tables_are_untouched", async () => {
    const before = await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-f084 ${sfx}`);
    const id = await seed("s", "2099-06-01T10:00:00Z");
    await superadmin.from("contact_messages").update({ read_at: new Date().toISOString() }).eq("id", id);
    const after = await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-f084 ${sfx}`);
    expect(after.count).toBe(before.count);
  });
});
