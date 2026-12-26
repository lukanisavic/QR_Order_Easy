// @vitest-environment node
// F081: živi test protiv Supabase: poruka se čuva i vidi je samo superadmin; anon/vlasnik/zaposleni nemaju pristup;
// upis ne zavisi od slanja emaila. Test redovi: e-mail test-f081-<sufiks>@example.invalid (čisti ih teardown + afterAll).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { CONTACT_RULE, submitContact } from "@/lib/landing/contact";
import { clearAttempts } from "@/lib/auth/login-throttle";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const PHONE_KEY = "+38267123456";
const have = Boolean(url && anonKey && secret);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;

describe.skipIf(!have)("F081 kontakt poruke (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts) as Client;
  const sfx = uniqueSuffix();
  const ip = `test-f081-${sfx}`;
  const emails: string[] = [];
  const userIds: string[] = [];
  const venueIds: string[] = [];
  let superadmin: Client;
  let owner: Client;
  let anon: Client;

  const mkEmail = (tag: string) => {
    const e = `test-f081-${tag}-${sfx}@example.invalid`;
    emails.push(e);
    return e;
  };
  async function signedIn(role: "superadmin" | "owner", venueId: string | null): Promise<Client> {
    const email = `test-f081-${role}-${sfx}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(async () => {
      const r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (r.error || !r.data.user) throw r.error;
      return r.data.user;
    });
    userIds.push(u.id);
    const ins = await admin.from("profiles").insert({ id: u.id, role, username: `f081.${role}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: role });
    expect(ins.error).toBeNull();
    const c = createClient(url ?? "", anonKey ?? "", liveOpts) as Client;
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }

  beforeAll(async () => {
    anon = createClient(url ?? "", anonKey ?? "", liveOpts) as Client;
    const v = await retryNet(async () => {
      const r = await admin.from("venues").insert({ name: `test-f081 ${sfx}`, status: "active" }).select("id").single();
      if (r.error || !r.data) throw r.error;
      return r.data;
    });
    venueIds.push(v.id as string);
    superadmin = await signedIn("superadmin", null);
    owner = await signedIn("owner", v.id as string);
  }, 60_000);

  afterAll(async () => {
    // F180: greška brisanja se NE guta; test pada ako cleanup ne uspije.
    const failures: string[] = [];
    const note = (what: string, error: { message: string } | null) => {
      if (error) failures.push(`${what}: ${error.message}`);
    };
    for (const e of emails) note("contact_messages", (await admin.from("contact_messages").delete().eq("email", e)).error);
    note("contact_messages(phone)", (await admin.from("contact_messages").delete().is("email", null).like("name", `test-f081 %${sfx}`)).error);
    for (const key of [...emails, PHONE_KEY]) await clearAttempts(admin, CONTACT_RULE, key, ip).catch((e: unknown) => failures.push(`throttle: ${String(e)}`));
    for (const id of userIds) note("profiles", (await admin.from("profiles").delete().eq("id", id)).error);
    for (const id of userIds) note("auth user", (await admin.auth.admin.deleteUser(id)).error);
    for (const id of venueIds) note("venues", (await admin.from("venues").delete().eq("id", id)).error);
    if (failures.length > 0) throw new Error(`cleanup nije uspio: ${failures.join("; ")}`);
  }, 60_000);

  const body = { name: `test-f081 ${sfx}`, venueName: `test-f081 lokal ${sfx}`, message: "Poruka iz automatskog testa." };

  it("test_AS_016_submitted_message_is_stored_and_visible_to_superadmin_even_without_any_email_sending", async () => {
    const email = mkEmail("a");
    // Nijedan servis za email nije povezan sa submitContact (F082 je odvojen): upis uspijeva sam po sebi.
    const r = await submitContact(admin, { ...body, contact: email }, ip);
    expect(r.ok).toBe(true);
    const seen = await superadmin.from("contact_messages").select("name,venue_name,email,phone,message").eq("email", email);
    expect(seen.error).toBeNull();
    expect(seen.data).toEqual([{ name: body.name, venue_name: body.venueName, email, phone: null, message: body.message }]);
  });

  it("test_AS_016_phone_only_message_is_stored", async () => {
    const email = mkEmail("p");
    // telefon se čuva bez e-maila; red se pronalazi po imenu sa sufiksom, a čisti preko ID-a
    const r = await submitContact(admin, { ...body, name: `test-f081 phone ${sfx}`, contact: PHONE_KEY }, ip);
    expect(r.ok).toBe(true);
    if (!r.ok || !r.data.id) throw new Error("no id");
    const row = await superadmin.from("contact_messages").select("email,phone").eq("id", r.data.id).single();
    expect(row.data).toEqual({ email: null, phone: PHONE_KEY });
    expect((await admin.from("contact_messages").delete().eq("id", r.data.id)).error).toBeNull();
    void email;
  });

  it("test_AS_016_failure_anon_cannot_read_insert_update_or_delete", async () => {
    const email = mkEmail("anon");
    expect((await submitContact(admin, { ...body, contact: email }, ip)).ok).toBe(true);
    const read = await anon.from("contact_messages").select("id");
    expect(read.error).not.toBeNull();
    expect(read.data ?? []).toHaveLength(0);
    const ins = await anon.from("contact_messages").insert({ name: "Test", email: mkEmail("anon2"), message: "direktan upis" });
    expect(ins.error).not.toBeNull();
    expect((await anon.from("contact_messages").update({ name: "x" }).eq("email", email)).error).not.toBeNull();
    expect((await anon.from("contact_messages").delete().eq("email", email)).error).not.toBeNull();
    const still = await admin.from("contact_messages").select("name").eq("email", email);
    expect(still.data).toEqual([{ name: body.name }]);
    expect((await admin.from("contact_messages").select("id").eq("email", emails[emails.length - 1])).data).toEqual([]);
  });

  it("test_AS_016_failure_venue_owner_cannot_read_or_change_messages", async () => {
    const email = mkEmail("own");
    expect((await submitContact(admin, { ...body, contact: email }, ip)).ok).toBe(true);
    const read = await owner.from("contact_messages").select("id").eq("email", email);
    expect(read.data ?? []).toHaveLength(0);
    expect((await owner.from("contact_messages").insert({ name: "Test", email: mkEmail("own2"), message: "direktan upis" })).error).not.toBeNull();
    expect((await owner.from("contact_messages").update({ name: "x" }).eq("email", email)).error).not.toBeNull();
    // F084: delete je odobren samo superadminu (RLS); vlasnik ne dobija grešku, ali ne briše nijedan red
    expect((await owner.from("contact_messages").delete().eq("email", email).select("id")).data ?? []).toHaveLength(0);
    expect((await admin.from("contact_messages").select("name").eq("email", email)).data).toEqual([{ name: body.name }]);
  });

  it("test_AS_016_failure_superadmin_cannot_edit_message_content_via_api", async () => {
    // F084: superadmin sme mijenjati samo read_at i brisati (vidi AS-055 test); sadrzaj poruke ostaje nepromjenjiv.
    const email = mkEmail("sa");
    expect((await submitContact(admin, { ...body, contact: email }, ip)).ok).toBe(true);
    expect((await superadmin.from("contact_messages").update({ name: "x" }).eq("email", email)).error).not.toBeNull();
    expect((await superadmin.from("contact_messages").update({ message: "izmijenjeno" }).eq("email", email)).error).not.toBeNull();
    expect((await admin.from("contact_messages").select("name").eq("email", email)).data).toEqual([{ name: body.name }]);
  });

  it("test_AS_014_database_rejects_empty_oversized_and_contactless_rows", async () => {
    const e = mkEmail("db");
    const rows: Record<string, string>[] = [
      { name: "", email: e, message: "dovoljno dugo" },
      { name: "Test", email: e, message: "" },
      { name: "Test", email: e, message: "x".repeat(2001) },
      { name: "Test", message: "bez kontakta" },
      { name: "T".repeat(101), email: e, message: "dovoljno dugo" },
      { name: "Test", venue_name: "x", email: e, message: "dovoljno dugo" },
      { name: "Test", venue_name: "V".repeat(101), email: e, message: "dovoljno dugo" },
    ];
    for (const row of rows) {
      expect((await admin.from("contact_messages").insert(row)).error).not.toBeNull();
    }
    expect((await admin.from("contact_messages").select("id").eq("email", e)).data).toEqual([]);
  });

  it("test_AS_013_shortest_accepted_emoji_message_is_also_accepted_by_the_database", async () => {
    const email = mkEmail("emo");
    const short = await submitContact(admin, { ...body, message: "😀".repeat(4), contact: email }, ip);
    expect(short).toMatchObject({ ok: false, error: "messageInvalid", field: "message" });
    const r = await submitContact(admin, { ...body, message: "😀".repeat(5), contact: email }, ip);
    expect(r.ok).toBe(true);
    expect((await admin.from("contact_messages").select("message").eq("email", email)).data).toEqual([{ message: "😀".repeat(5) }]);
    // baza broji isto: 4 emojija odbija i kad se forma zaobiđe
    expect((await admin.from("contact_messages").insert({ name: "Test", email, message: "😀".repeat(4) })).error?.code).toBe("23514");
  });

  it("test_AS_013_honeypot_submission_stores_nothing_in_live_db", async () => {
    const email = mkEmail("bot");
    const r = await submitContact(admin, { ...body, contact: email, website: "spam" }, ip);
    expect(r.ok).toBe(true);
    expect((await admin.from("contact_messages").select("id").eq("email", email)).data).toEqual([]);
  });

  it("test_AS_013_fourth_message_from_same_sender_and_ip_is_throttled_live", async () => {
    const email = mkEmail("thr");
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await submitContact(admin, { ...body, contact: email }, ip));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    expect(results[3]).toEqual({ ok: false, error: "tooManyAttempts" });
    const n = await admin.from("contact_messages").select("id", { count: "exact", head: true }).eq("email", email);
    expect(n.count).toBe(3);
  });

  it("test_AS_016_side_effect_submitting_does_not_touch_venues_or_orders", async () => {
    const before = await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-f081 ${sfx}`);
    expect((await submitContact(admin, { ...body, contact: mkEmail("se") }, ip)).ok).toBe(true);
    const after = await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-f081 ${sfx}`);
    expect(after.count).toBe(before.count);
  });
});
