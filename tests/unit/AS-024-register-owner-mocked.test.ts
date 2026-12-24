import { describe, expect, it, vi } from "vitest";

const capture = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: capture }));
import { registerOwner } from "@/lib/auth/register-owner";

type Opts = {
  existingUsername?: boolean;
  existingError?: boolean;
  createError?: { code?: string; message: string } | null;
  venueError?: boolean;
  profileError?: { code?: string; message: string } | null;
  rollbackThrows?: boolean;
  deleteUserError?: boolean;
  venueDeleteError?: boolean;
  orphanId?: string | null;
  orphanRpcError?: boolean;
  /** createError važi samo za prvi poziv (nakon čišćenja siročeta drugi uspijeva). */
  createErrorOnce?: boolean;
};

function mkAdmin(o: Opts = {}) {
  const calls = { deleteUser: vi.fn(), venueDelete: vi.fn(), createUser: vi.fn(), rpc: vi.fn() };
  let createCount = 0;
  const admin = {
    rpc: async (fn: string, args: unknown) => {
      calls.rpc(fn, args);
      return o.orphanRpcError ? { data: null, error: { message: "rpc failed" } } : { data: o.orphanId ?? null, error: null };
    },
    auth: {
      admin: {
        createUser: async (args: unknown) => {
          calls.createUser(args);
          createCount++;
          return o.createError && !(o.createErrorOnce && createCount > 1)
            ? { data: { user: null }, error: o.createError }
            : { data: { user: { id: "u1" } }, error: null };
        },
        deleteUser: async (id: string) => {
          calls.deleteUser(id);
          if (o.rollbackThrows) throw new Error("boom");
          return { error: o.deleteUserError ? { message: "deleteUser failed" } : null };
        },
      },
    },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () =>
                o.existingError
                  ? { data: null, error: { message: "x" } }
                  : { data: o.existingUsername ? { id: "p0" } : null, error: null },
            }),
          }),
          insert: async () => ({ error: o.profileError ?? null }),
        };
      }
      return {
        insert: () => ({
          select: () => ({
            single: async () =>
              o.venueError ? { data: null, error: { message: "x" } } : { data: { id: "v1" }, error: null },
          }),
        }),
        delete: () => ({
          eq: async (_c: string, id: string) => {
            calls.venueDelete(id);
            return { error: o.venueDeleteError ? { message: "venue delete failed" } : null };
          },
        }),
      };
    },
  };
  return { admin: admin as never, calls };
}

const input = { username: "Neko", email: "n@example.com", password: "Lozinka-123", venueName: "Lokal" };

describe("AS-024 / AS-028 registerOwner (mock admin, bez baze)", () => {
  it("test_AS_028_happy_path_creates_confirmed_user_venue_and_profile", async () => {
    const { admin, calls } = mkAdmin();
    const r = await registerOwner(admin, input);
    expect(r).toEqual({ ok: true, data: { userId: "u1", venueId: "v1" } });
    expect(calls.createUser).toHaveBeenCalledWith(expect.objectContaining({ email_confirm: true }));
    expect(calls.deleteUser).not.toHaveBeenCalled();
  });
  it("test_AS_024_invalid_input_is_rejected_before_any_db_call", async () => {
    const { admin, calls } = mkAdmin();
    const r = await registerOwner(admin, { ...input, password: "kratko1" });
    expect(r.ok).toBe(false);
    expect(calls.createUser).not.toHaveBeenCalled();
  });
  it("test_AS_025_existing_username_returns_usernameTaken", async () => {
    const { admin } = mkAdmin({ existingUsername: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
  });
  it("test_AS_025_username_lookup_error_returns_generic", async () => {
    const { admin } = mkAdmin({ existingError: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_026_email_exists_code_returns_emailTaken", async () => {
    const { admin } = mkAdmin({ createError: { code: "email_exists", message: "x" } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "emailTaken", field: "email" });
  });
  it("test_AS_024_email_taken_by_orphan_account_is_cleaned_and_registration_retried", async () => {
    const { admin, calls } = mkAdmin({ createError: { code: "email_exists", message: "x" }, createErrorOnce: true, orphanId: "orph-1" });
    expect(await registerOwner(admin, input)).toEqual({ ok: true, data: { userId: "u1", venueId: "v1" } });
    expect(calls.rpc).toHaveBeenCalledWith("orphan_owner_auth_user_id", { p_email: "n@example.com" });
    expect(calls.deleteUser).toHaveBeenCalledWith("orph-1");
    expect(calls.createUser).toHaveBeenCalledTimes(2);
  });
  it("test_AS_024_email_taken_without_orphan_stays_emailTaken_and_deletes_nothing", async () => {
    const { admin, calls } = mkAdmin({ createError: { code: "email_exists", message: "x" }, orphanId: null });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "emailTaken", field: "email" });
    expect(calls.deleteUser).not.toHaveBeenCalled();
  });
  it("test_AS_024_orphan_lookup_error_or_failed_cleanup_returns_emailTaken", async () => {
    const a = mkAdmin({ createError: { code: "email_exists", message: "x" }, orphanRpcError: true });
    expect(await registerOwner(a.admin, input)).toEqual({ ok: false, error: "emailTaken", field: "email" });
    const b = mkAdmin({ createError: { code: "email_exists", message: "x" }, orphanId: "o2", deleteUserError: true });
    expect(await registerOwner(b.admin, input)).toEqual({ ok: false, error: "emailTaken", field: "email" });
  });
  it("test_AS_024_still_taken_after_orphan_cleanup_returns_emailTaken", async () => {
    const { admin } = mkAdmin({ createError: { code: "email_exists", message: "x" }, orphanId: "o3" });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "emailTaken", field: "email" });
  });
  it("test_AS_026_user_already_exists_code_returns_emailTaken", async () => {
    const { admin } = mkAdmin({ createError: { code: "user_already_exists", message: "x" } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "emailTaken", field: "email" });
  });
  it("test_AS_026_message_text_alone_is_not_treated_as_duplicate_email_and_goes_to_sentry", async () => {
    capture.mockClear();
    const { admin } = mkAdmin({ createError: { message: "relation foo exists; User already been registered" } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(capture).toHaveBeenCalled();
  });
  it("test_AS_025_generic_and_rollback_failures_are_reported_to_sentry", async () => {
    capture.mockClear();
    const { admin } = mkAdmin({ venueError: true, rollbackThrows: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(capture.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
  it("test_AS_024_other_create_error_returns_generic", async () => {
    const { admin } = mkAdmin({ createError: { message: "db down" } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_024_venue_insert_failure_rolls_back_user", async () => {
    const { admin, calls } = mkAdmin({ venueError: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(calls.deleteUser).toHaveBeenCalledWith("u1");
    expect(calls.venueDelete).not.toHaveBeenCalled();
  });
  it("test_AS_025_23505_race_rolls_back_venue_and_user_and_returns_usernameTaken", async () => {
    const { admin, calls } = mkAdmin({ profileError: { code: "23505", message: 'duplicate key value violates unique constraint "profiles_username_key"' } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(calls.venueDelete).toHaveBeenCalledWith("v1");
    expect(calls.deleteUser).toHaveBeenCalledWith("u1");
  });
  it("test_AS_024_profile_other_error_rolls_back_and_returns_generic", async () => {
    const { admin, calls } = mkAdmin({ profileError: { code: "XX", message: "x" } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(calls.venueDelete).toHaveBeenCalledWith("v1");
    expect(calls.deleteUser).toHaveBeenCalledWith("u1");
  });
  it("test_AS_024_rollback_failure_is_swallowed_and_result_still_generic", async () => {
    const { admin } = mkAdmin({ venueError: true, rollbackThrows: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_025_23505_on_a_different_constraint_is_generic_and_reported_not_usernameTaken", async () => {
    capture.mockClear();
    const { admin, calls } = mkAdmin({ profileError: { code: "23505", message: 'duplicate key value violates unique constraint "profiles_pkey"' } });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(capture).toHaveBeenCalled();
    expect(calls.deleteUser).toHaveBeenCalledWith("u1");
  });
  it("test_AS_024_rollback_returned_error_from_venue_delete_is_reported_to_sentry", async () => {
    capture.mockClear();
    const { admin, calls } = mkAdmin({ profileError: { code: "XX", message: "x" }, venueDeleteError: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(capture).toHaveBeenCalledWith(expect.objectContaining({ message: "venue delete failed" }));
    expect(calls.deleteUser).toHaveBeenCalledWith("u1"); // čišćenje nastavlja uprkos grešci
  });
  it("test_AS_024_rollback_returned_error_from_deleteUser_is_reported_to_sentry", async () => {
    capture.mockClear();
    const { admin } = mkAdmin({ venueError: true, deleteUserError: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(capture).toHaveBeenCalledWith(expect.objectContaining({ message: "deleteUser failed" }), expect.anything());
  });
  it("test_AS_024_rollback_retries_deleteUser_and_reports_orphan_id_when_all_attempts_fail", async () => {
    capture.mockClear();
    const { admin, calls } = mkAdmin({ profileError: { code: "XX", message: "x" }, deleteUserError: true });
    expect(await registerOwner(admin, input)).toEqual({ ok: false, error: "generic" });
    expect(calls.deleteUser.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(capture).toHaveBeenCalledWith(expect.anything(), { extra: { orphanAuthUserId: "u1" } });
  });
});
