// F063: logika dodavanja zaposlenog (bez baze).
import { beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: sentry, captureMessage: sentry }));
import { createStaff, staffEmail, validateStaff } from "@/lib/auth/staff";

type Err = { code?: string; message?: string; details?: string } | null;
function fake(o: { existing?: { id: string } | null; existingErr?: Err; create?: { user: { id: string } | null; error: Err }; profileErr?: Err; deleteThrows?: boolean } = {}) {
  const calls = { createUser: [] as unknown[], insert: [] as unknown[], deleteUser: [] as string[] };
  const admin = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: o.existing ?? null, error: o.existingErr ?? null }) }) }),
      insert: async (r: unknown) => {
        calls.insert.push(r);
        return { error: o.profileErr ?? null };
      },
    }),
    auth: {
      admin: {
        createUser: async (a: unknown) => {
          calls.createUser.push(a);
          const c = o.create ?? { user: { id: "u1" }, error: null };
          return { data: { user: c.user }, error: c.error };
        },
        deleteUser: async (id: string) => {
          calls.deleteUser.push(id);
          if (o.deleteThrows) throw new Error("net");
          return { error: null };
        },
      },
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
    const { admin, calls } = fake({ profileErr: { code: "23505", message: 'duplicate key value violates unique constraint "profiles_username_key"' } });
    expect(await createStaff(admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(calls.deleteUser).toEqual(["u1"]);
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
    expect(f.calls.deleteUser).toEqual(["u1"]);
    f = fake({ profileErr: { code: "23505", message: "other_constraint" } });
    expect(await createStaff(f.admin, { venueId: "v1" }, input)).toEqual({ ok: false, error: "generic" });
    expect(sentry).toHaveBeenCalled();
  });
});
