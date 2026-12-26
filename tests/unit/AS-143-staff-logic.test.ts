// F063: logika dodavanja zaposlenog (bez baze).
import { beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: sentry, captureMessage: sentry }));
import { createStaff, staffEmail, validateStaff } from "@/lib/auth/staff";

type Err = { code?: string; message?: string; details?: string } | null;
function fake(o: {
  existing?: { id: string } | null; existingErr?: Err; existingAfterFailedInsert?: { id: string } | null;
  create?: { user: { id: string } | null; error: Err }; createSecond?: { user: { id: string } | null; error: Err };
  profileErr?: Err; deleteThrows?: boolean; deleteError?: boolean; orphanId?: string | null; orphanErr?: boolean;
} = {}) {
  const calls = { createUser: [] as unknown[], insert: [] as unknown[], deleteUser: [] as string[], rpc: [] as unknown[], lookups: 0 };
  const admin = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: calls.lookups++ === 0 ? (o.existing ?? null) : (o.existingAfterFailedInsert ?? null), error: o.existingErr ?? null }) }) }),
      insert: async (r: unknown) => {
        calls.insert.push(r);
        return { error: o.profileErr ?? null };
      },
    }),
    auth: {
      admin: {
        createUser: async (a: unknown) => {
          calls.createUser.push(a);
          const c = (calls.createUser.length > 1 ? o.createSecond : o.create) ?? o.create ?? { user: { id: "u1" }, error: null };
          return { data: { user: c.user }, error: c.error };
        },
        deleteUser: async (id: string) => {
          calls.deleteUser.push(id);
          if (o.deleteThrows) throw new Error("net");
          return { error: o.deleteError ? { message: "x" } : null };
        },
      },
    },
    rpc: async (name: string, args: unknown) => {
      calls.rpc.push([name, args]);
      return { data: o.orphanId ?? null, error: o.orphanErr ? { message: "x" } : null };
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { admin: admin as any, calls };
}
const input = { username: "Konobar.1", password: "Lozinka-123" };

beforeEach(() => sentry.mockClear());

describe("F063 createStaff", () => {
  it("test_AS_143_only_username_and_password_create_staff_with_internal_email_in_owner_venue", async () => {
    const { admin, calls } = fake();
    const r = await createStaff(admin, { venueId: "v1" }, input);
    expect(r).toEqual({ ok: true, data: { userId: "u1" } });
    expect(calls.createUser).toEqual([{ email: "konobar.1@staff.qr-order-easy.invalid", password: "Lozinka-123", email_confirm: true }]);
    expect(calls.insert).toEqual([{ id: "u1", role: "staff", username: "konobar.1", venue_id: "v1", display_name: "konobar.1" }]);
    expect(staffEmail("a.b")).toBe("a.b@staff.qr-order-easy.invalid");
  });

  it("test_AS_143_venue_comes_from_actor_never_from_input", async () => {
    const { admin, calls } = fake();
    await createStaff(admin, { venueId: "v1" }, { ...input, venue_id: "evil", role: "owner", venueId: "evil" });
    expect(calls.insert[0]).toMatchObject({ role: "staff", venue_id: "v1" });
  });

  it("test_AS_144_taken_username_is_rejected_before_creating_anything", async () => {
    const { admin, calls } = fake({ existing: { id: "x" } });
    expect(await createStaff(admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(calls.createUser).toHaveLength(0);
  });

  it("test_AS_144_race_on_unique_index_maps_to_usernameTaken_and_removes_auth_user", async () => {
    // ime ograničenja se namjerno ne gleda: odlučuje ono što je stvarno u bazi
    const { admin, calls } = fake({ profileErr: { code: "23505", message: "any text" }, existingAfterFailedInsert: { id: "winner" } });
    expect(await createStaff(admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(calls.deleteUser).toEqual(["u1"]);
  });

  it("test_AS_144_when_profile_insert_and_rollback_both_fail_it_retries_reports_orphan_and_next_try_heals_it", async () => {
    const f = fake({ profileErr: { code: "23503", message: "fk" }, deleteError: true });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    expect(f.calls.deleteUser).toEqual(["u1", "u1", "u1"]); // više pokušaja brisanja
    expect(sentry).toHaveBeenCalledWith(expect.anything(), { extra: { orphanAuthUserId: "u1" } }); // prijavljen ID siročeta
    // sljedeći pokušaj istog imena: nalog postoji bez profila, briše se i ime se dodjeljuje
    const g = fake({ create: { user: null, error: { code: "email_exists" } }, createSecond: { user: { id: "u2" }, error: null }, orphanId: "u1" });
    expect(await createStaff(g.admin, { venueId: "v1" }, input)).toEqual({ ok: true, data: { userId: "u2" } });
    expect(g.calls.rpc).toEqual([["orphan_auth_user_id", { p_email: "konobar.1@staff.qr-order-easy.invalid" }]]);
    expect(g.calls.deleteUser).toEqual(["u1"]);
    expect(g.calls.createUser).toHaveLength(2);
    expect(g.calls.insert).toEqual([{ id: "u2", role: "staff", username: "konobar.1", venue_id: "v1", display_name: "konobar.1" }]);
  });

  it("test_AS_144_email_exists_with_a_real_profile_stays_username_taken_and_failures_are_generic", async () => {
    // F226 (AS-167): kvar provjere ili brisanja siročeta je opšta greška, ne „ime je zauzeto“
    for (const [o, expected] of [
      [{ orphanId: null }, { ok: false, error: "usernameTaken", field: "username" }],
      [{ orphanErr: true }, { ok: false, error: "generic" }],
      [{ orphanId: "u9", deleteError: true }, { ok: false, error: "generic" }],
    ] as const) {
      const f = fake({ create: { user: null, error: { code: "user_already_exists" } }, ...o });
      expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual(expected);
      expect(f.calls.insert).toHaveLength(0);
    }
    // nalog je uklonjen, ali se ime u međuvremenu opet zauzelo
    const g = fake({ create: { user: null, error: { code: "email_exists" } }, createSecond: { user: null, error: { code: "email_exists" } }, orphanId: "u1" });
    expect(await createStaff(g.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
  });

  it("test_AS_144_existing_internal_email_means_username_taken", async () => {
    const { admin } = fake({ create: { user: null, error: { code: "email_exists" } } });
    expect(await createStaff(admin, { venueId: "v1" }, input)).toMatchObject({ ok: false, error: "usernameTaken" });
  });

  it("test_AS_143_invalid_input_is_rejected_per_field", async () => {
    const { admin, calls } = fake();
    for (const [raw, error, field] of [
      [{ username: "ab", password: "Lozinka-123" }, "usernameInvalid", "username"],
      [{ username: "Ime Prezime", password: "Lozinka-123" }, "usernameInvalid", "username"],
      [{ username: "dobro.ime", password: "kratko" }, "passwordShort", "password"],
      [{ username: "dobro.ime", password: "x".repeat(80) }, "passwordLong", "password"],
      [null, "usernameInvalid", "username"],
    ] as const) {
      expect(await createStaff(admin, { venueId: "v1" }, raw)).toEqual({ ok: false, error, field });
    }
    expect(validateStaff({ username: "dobro.ime", password: 5 })).toMatchObject({ ok: false, field: "password" });
    expect(calls.createUser).toHaveLength(0);
  });

  it("test_AS_143_non_owner_is_forbidden_without_any_write", async () => {
    const { admin, calls } = fake();
    expect(await createStaff(admin, null, input)).toEqual({ ok: false, error: "forbidden" });
    expect(calls.createUser).toHaveLength(0);
  });

  it("test_AS_143_backend_failures_are_generic_and_reported", async () => {
    let f = fake({ existingErr: { message: "net" } });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    f = fake({ create: { user: null, error: { code: "x" } } });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    f = fake({ create: { user: null, error: null } });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    f = fake({ profileErr: { code: "23503", message: "fk" }, deleteThrows: true });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    expect(f.calls.deleteUser).toEqual(["u1", "u1", "u1"]);
    f = fake({ profileErr: { code: "23505", message: "other_constraint" } });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    expect(sentry).toHaveBeenCalled();
  });
});
