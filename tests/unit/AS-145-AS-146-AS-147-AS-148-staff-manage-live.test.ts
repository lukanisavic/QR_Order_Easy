// @vitest-environment node
// F064: živi test liste, nove lozinke i uklanjanja zaposlenih (prave sesije; test podaci sa prefiksom test).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { login } from "@/lib/auth/login";
import { registerOwner } from "@/lib/auth/register-owner";
import { createStaff, removeStaff, setStaffPassword } from "@/lib/auth/staff";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();
const STAFF_PASSWORD = randomPassword();
const NEW_PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");

describe.skipIf(!have)("F064 upravljanje zaposlenima (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const anon = () => createClient(url ?? "http://localhost:54321", anonKey ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  const mkOwner = async (tag: string) => {
    const r = await registerOwner(admin, { username: `test.f64${tag}.${sfx}`.slice(0, 30), email: `test-f64-${tag}-${sfx}@example.invalid`, password: PASSWORD, venueName: `test-f64 ${tag} ${sfx}` });
    if (!r.ok) throw new Error(`owner ${r.error}`);
    userIds.push(r.data.userId);
    venueIds.push(r.data.venueId);
    // lokal je nakon registracije na čekanju; RLS za zaposlene traži odobren (aktivan) lokal
    const act = await admin.from("venues").update({ status: "active" }).eq("id", r.data.venueId);
    if (act.error) throw act.error;
    return { ...r.data, email: `test-f64-${tag}-${sfx}@example.invalid` };
  };
  const mkStaff = async (venueId: string, tag: string) => {
    const username = `test.f64s${tag}.${sfx}`.slice(0, 30);
    const r = await createStaff(admin, { venueId }, { username, password: STAFF_PASSWORD });
    if (!r.ok) throw new Error(`staff ${r.error}`);
    userIds.push(r.data.userId);
    return { id: r.data.userId, username };
  };
  const signIn = async (username: string, password: string) => {
    const c = anon();
    const r = await login(admin, (cr) => c.auth.signInWithPassword(cr), { identifier: username, password });
    return { c, r };
  };

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venueIds) {
        await step(admin.from("orders").delete().eq("venue_id", id));
        await step(admin.from("tables").delete().eq("venue_id", id));
      }
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  }, 60_000);

  it("test_AS_145_AS_148_owner_sees_own_staff_list_and_never_staff_of_other_venues", async () => {
    const o1 = await mkOwner("a1");
    const o2 = await mkOwner("a2");
    const s1 = await mkStaff(o1.venueId, "a1");
    const s2 = await mkStaff(o2.venueId, "a2");
    const c1 = anon();
    expect((await c1.auth.signInWithPassword({ email: o1.email, password: PASSWORD })).error).toBeNull();
    // isti upit kao stranica: lokal vlasnika + role staff
    const own = await c1.from("profiles").select("id, username").eq("venue_id", o1.venueId).eq("role", "staff");
    expect(own.data).toEqual([{ id: s1.id, username: s1.username }]);
    // čak i pokušaj čitanja tuđeg lokala vraća prazno (RLS)
    expect((await c1.from("profiles").select("id").eq("venue_id", o2.venueId).eq("role", "staff")).data).toEqual([]);
    expect((await c1.from("profiles").select("id").eq("id", s2.id)).data).toEqual([]);
  });

  it("test_AS_146_new_password_works_old_stops_and_other_staff_unaffected", async () => {
    const o = await mkOwner("b");
    const s = await mkStaff(o.venueId, "b");
    const other = await mkStaff(o.venueId, "b2");
    expect(await setStaffPassword(admin, { venueId: o.venueId }, s.id, NEW_PASSWORD)).toEqual({ ok: true });
    expect((await signIn(s.username, NEW_PASSWORD)).r.ok).toBe(true);
    expect((await signIn(s.username, STAFF_PASSWORD)).r).toEqual({ ok: false, error: "invalidCredentials" });
    expect((await signIn(other.username, STAFF_PASSWORD)).r.ok).toBe(true);
    // neispravna lozinka ništa ne mijenja
    expect(await setStaffPassword(admin, { venueId: o.venueId }, s.id, "kratko")).toMatchObject({ ok: false, error: "passwordShort" });
    expect((await signIn(s.username, NEW_PASSWORD)).r.ok).toBe(true);
  });

  it("test_AS_146_new_password_ends_the_old_session_but_not_other_staff_sessions", async () => {
    const o = await mkOwner("g");
    const s = await mkStaff(o.venueId, "g");
    const other = await mkStaff(o.venueId, "g2");
    const old = await signIn(s.username, STAFF_PASSWORD);
    const bystander = await signIn(other.username, STAFF_PASSWORD);
    expect(old.r.ok).toBe(true);
    expect((await old.c.auth.getUser()).error).toBeNull(); // sesija radi prije promjene
    expect(await setStaffPassword(admin, { venueId: o.venueId }, s.id, NEW_PASSWORD)).toEqual({ ok: true });
    const after = await old.c.auth.getUser();
    expect(after.error).not.toBeNull();
    expect(after.data.user).toBeNull();
    expect((await old.c.auth.refreshSession()).error).not.toBeNull();
    expect((await bystander.c.auth.getUser()).error).toBeNull();
    expect((await signIn(s.username, NEW_PASSWORD)).r.ok).toBe(true);
  });

  it("test_AS_146_AS_147_owner_of_another_venue_is_rejected_and_nothing_changes", async () => {
    const o1 = await mkOwner("c1");
    const o2 = await mkOwner("c2");
    const s = await mkStaff(o1.venueId, "c");
    expect(await setStaffPassword(admin, { venueId: o2.venueId }, s.id, NEW_PASSWORD)).toEqual({ ok: false, error: "notFound" });
    expect(await removeStaff(admin, { venueId: o2.venueId }, s.id)).toEqual({ ok: false, error: "notFound" });
    // ni vlasnik (role owner) se ne može ukloniti ovim putem
    expect(await removeStaff(admin, { venueId: o1.venueId }, o1.userId)).toEqual({ ok: false, error: "notFound" });
    expect((await signIn(s.username, STAFF_PASSWORD)).r.ok).toBe(true);
    expect((await signIn(`test.f64${"c1"}.${sfx}`.slice(0, 30), PASSWORD)).r.ok).toBe(true);
    expect((await admin.from("profiles").select("id").eq("id", s.id)).data).toHaveLength(1);
  });

  it("test_AS_147_removed_staff_cannot_sign_in_loses_session_and_panel_access", async () => {
    const o = await mkOwner("d");
    const s = await mkStaff(o.venueId, "d");
    const keep = await mkStaff(o.venueId, "d2");
    const { c, r } = await signIn(s.username, STAFF_PASSWORD);
    expect(r.ok).toBe(true);
    expect((await c.from("profiles").select("role").eq("id", s.id).single()).data).toEqual({ role: "staff" });

    expect(await removeStaff(admin, { venueId: o.venueId }, s.id)).toEqual({ ok: true });

    expect((await signIn(s.username, STAFF_PASSWORD)).r).toEqual({ ok: false, error: "invalidCredentials" });
    expect((await c.auth.getUser()).error).not.toBeNull(); // stara sesija više ne vrijedi
    expect((await c.from("profiles").select("role").eq("id", s.id)).data).toEqual([]);
    expect((await admin.from("profiles").select("id").eq("id", s.id)).data).toEqual([]);
    expect((await admin.auth.admin.getUserById(s.id)).data.user).toBeNull();
    // ostali zaposleni nisu pogođeni
    expect((await signIn(keep.username, STAFF_PASSWORD)).r.ok).toBe(true);
    // ime je ponovo slobodno
    const again = await createStaff(admin, { venueId: o.venueId }, { username: s.username, password: STAFF_PASSWORD });
    expect(again.ok).toBe(true);
    if (again.ok) userIds.push(again.data.userId);
  });

  it("test_AS_147_removing_staff_with_accepted_orders_keeps_orders_and_name_snapshot", async () => {
    const o = await mkOwner("e");
    const s = await mkStaff(o.venueId, "e");
    const t = await admin.from("tables").insert({ venue_id: o.venueId, number: 1, name: "Sto 1" }).select("id").single();
    expect(t.error).toBeNull();
    const ord = await admin.from("orders").insert({ venue_id: o.venueId, table_id: t.data!.id, device_token: "dev-f064-aaaaaaaa" }).select("id").single();
    expect(ord.error).toBeNull();
    const { c } = await signIn(s.username, STAFF_PASSWORD);
    expect((await c.rpc("set_order_status", { p_order_id: ord.data!.id, p_new_status: "accepted" })).error).toBeNull();
    const before = (await admin.from("orders").select("status, accepted_by, accepted_by_name").eq("id", ord.data!.id).single()).data!;
    expect(before.accepted_by).toBe(s.id);
    expect(before.accepted_by_name).toBe(s.username);

    expect(await removeStaff(admin, { venueId: o.venueId }, s.id)).toEqual({ ok: true });

    const after = (await admin.from("orders").select("status, accepted_by, accepted_by_name").eq("id", ord.data!.id).single()).data!;
    expect(after).toEqual({ status: "accepted", accepted_by: null, accepted_by_name: s.username });
  });
});
