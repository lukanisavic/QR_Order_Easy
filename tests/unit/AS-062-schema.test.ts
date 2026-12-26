// @vitest-environment node
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

describe.skipIf(!have)("AS-062 neprijavljen korisnik ne čita profile i lokale (živa baza)", () => {
  const anon = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];

  const mkVenue = (...a: Parameters<typeof mkVenueRaw>) => retryNet(() => mkVenueRaw(...a));
  async function mkVenueRaw(extra: Record<string, unknown> = {}) {
    const { data, error } = await admin
      .from("venues")
      .insert({ name: `test-f008 ${suffix}`, ...extra })
      .select()
      .single();
    if (data) venueIds.push(data.id);
    return { data, error };
  }
  // F208: kad lokal mora nastati, greška baze se vidi (ne "Cannot read properties of null").
  async function mustMkVenue(extra: Record<string, unknown> = {}) {
    const { data, error } = await mkVenue(extra);
    if (error || !data) throw new Error(`test venue insert failed: ${error?.message ?? "no row"}`);
    return data;
  }
  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(tag: string) {
    const { data, error } = await admin.auth.admin.createUser({
      email: `test-f008-${tag}-${suffix}@example.invalid`,
      password: randomPassword(),
      email_confirm: true,
    });
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    return data.user.id;
  }

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  it("test_AS_062_anon_cannot_read_profiles", async () => {
    const venue = await mustMkVenue({ status: "active" });
    const uid = await mkUser("a");
    const ins = await admin
      .from("profiles")
      .insert({ id: uid, role: "owner", username: `own.${suffix}`, venue_id: venue.id });
    expect(ins.error).toBeNull();
    // pozitivna kontrola (F200): profil postoji
    expect((await admin.from("profiles").select("id").eq("id", uid)).data).toHaveLength(1);
    const { data, error } = await anon.from("profiles").select("*");
    expect(error?.code ?? null).toSatisfy((c: string | null) => c === null || c === "42501");
    expect(data ?? []).toHaveLength(0);
    const byName = await anon.from("profiles").select("username").eq("username", `own.${suffix}`);
    expect(byName.data ?? []).toHaveLength(0);
  });

  it("test_AS_062_anon_cannot_read_venues", async () => {
    // F200: aktivan lokal, inače bi prazan rezultat mogao doći samo od filtera po statusu
    const venue = await mustMkVenue({ status: "active" });
    expect((await admin.from("venues").select("id").eq("id", venue.id)).data).toHaveLength(1);
    const { data } = await anon.from("venues").select("*");
    expect(data ?? []).toHaveLength(0);
  });

  it("test_AS_062_anon_cannot_write_profiles_or_venues", async () => {
    const v = await anon.from("venues").insert({ name: "hack" });
    expect(v.error).not.toBeNull();
    const p = await anon
      .from("profiles")
      .insert({ id: crypto.randomUUID(), role: "superadmin", username: `hack${suffix}` });
    expect(p.error).not.toBeNull();
  });

  it("test_AS_062_venue_defaults_and_invalid_inputs_rejected", async () => {
    const ok = await mkVenue();
    expect(ok.data?.status).toBe("pending");
    expect(ok.data?.paid_until).toBeNull();
    expect((await mkVenue({ status: "nepoznat" })).error).not.toBeNull();
    expect((await mkVenue({ brand_color: "crvena" })).error).not.toBeNull();
    expect((await mkVenue({ name: "  " })).error).not.toBeNull();
    for (const status of ["trial", "active", "disabled", "rejected"]) {
      expect((await mkVenue({ status })).error).toBeNull();
    }
  });

  it("test_AS_062_profile_constraints", async () => {
    const venue = await mustMkVenue();
    const u1 = await mkUser("b");
    const u2 = await mkUser("c");
    const u3 = await mkUser("d");
    const bad = (username: string) =>
      admin.from("profiles").insert({ id: u1, role: "staff", username, venue_id: venue.id });
    expect((await bad("ab")).error).not.toBeNull(); // prekratko
    expect((await bad("a".repeat(31))).error).not.toBeNull(); // predugo
    expect((await bad("ima razmak")).error).not.toBeNull();
    expect((await bad("Veliko")).error).not.toBeNull(); // velika slova
    // superadmin ne smije imati lokal, staff mora imati
    const sa = await admin
      .from("profiles")
      .insert({ id: u1, role: "superadmin", username: `sa.${suffix}`, venue_id: venue.id });
    expect(sa.error).not.toBeNull();
    const st = await admin.from("profiles").insert({ id: u1, role: "staff", username: `st.${suffix}` });
    expect(st.error).not.toBeNull();
    // jedan vlasnik po lokalu
    expect(
      (await admin.from("profiles").insert({ id: u1, role: "owner", username: `o1.${suffix}`, venue_id: venue.id }))
        .error,
    ).toBeNull();
    expect(
      (await admin.from("profiles").insert({ id: u2, role: "owner", username: `o2.${suffix}`, venue_id: venue.id }))
        .error,
    ).not.toBeNull();
    // korisničko ime jedinstveno bez obzira na velika/mala slova (citext)
    const dupe = await admin
      .from("profiles")
      .insert({ id: u3, role: "staff", username: `o1.${suffix}`, venue_id: venue.id });
    expect(dupe.error).not.toBeNull();
    // zaposleni se može dodati
    expect(
      (await admin.from("profiles").insert({ id: u3, role: "staff", username: `s1.${suffix}`, venue_id: venue.id }))
        .error,
    ).toBeNull();
    // profil bez postojećeg auth korisnika odbijen
    const orphan = await admin
      .from("profiles")
      .insert({ id: crypto.randomUUID(), role: "staff", username: `orph.${suffix}`, venue_id: venue.id });
    expect(orphan.error).not.toBeNull();
  });

  it("test_AS_062_other_venue_unaffected_by_removal", async () => {
    const a = await mustMkVenue();
    const b = await mustMkVenue();
    const u = await mkUser("e");
    await admin.from("profiles").insert({ id: u, role: "staff", username: `x.${suffix}`, venue_id: b.id });
    await admin.from("venues").delete().eq("id", a.id);
    const { data } = await admin.from("profiles").select("id").eq("venue_id", b.id);
    expect(data).toHaveLength(1);
  });
});
