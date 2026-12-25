// @vitest-environment node
// F195 / AS-165: skripta koja briše test podatke automatskih testova nikad ne dira prave podatke. Lažna baza, bez mreže.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runCleanup } from "../../scripts/cleanup-core.mjs";
import { purgeAllowed } from "../helpers/live-purge";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const OLD = "2026-12-01T00:00:00Z";
const URL_ = "https://abcref.supabase.co";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const TAG = "k7q";
const SFX = `m1abc2d${TAG}z9`;

type Row = Record<string, unknown>;
type Fail = { listUsers?: boolean; table?: string; rpc?: string };

function world(fail: Fail = {}, extraVenues: Row[] = []) {
  const venues: Row[] = [
    { id: id(1), name: "Caffe Bar Demo", created_at: OLD },
    { id: id(2), name: "Testo Pizza", created_at: OLD },
    { id: id(3), name: "F011 A kafana", created_at: OLD },
    { id: id(4), name: "Test lokal vlasnika", created_at: OLD },
    { id: id(5), name: `Test run ${SFX}`, created_at: OLD },
    { id: id(6), name: "Test bez vlasnika", created_at: OLD },
    ...extraVenues,
  ];
  const users = [
    { id: "demo", email: "demo.vlasnik@example.invalid", created_at: OLD },
    { id: "real2", email: "pizza@gmail.com", created_at: OLD },
    { id: "real3", email: "kafana@gmail.com", created_at: OLD },
    { id: "t4", email: "test-old@example.invalid", created_at: OLD },
    { id: "t5", email: `test-a-${SFX}@example.invalid`, created_at: OLD },
  ];
  const owner = (user: string, venue: number) => ({ id: user, venue_id: id(venue), role: "owner" });
  const tables: Record<string, Row[]> = {
    venues,
    profiles: [owner("demo", 1), owner("real2", 2), owner("real3", 3), owner("t4", 4), owner("t5", 5)],
    contact_messages: [{ id: "m1", email: `test-f081-${SFX}@example.invalid`, name: "x", created_at: OLD }],
  };
  const calls: { rpc: [string, unknown][]; deletedUsers: string[]; deletedMessages: unknown[] } = { rpc: [], deletedUsers: [], deletedMessages: [] };
  let reads = 0;
  const query = (table: string) => {
    const q = {
      select: () => q,
      not: () => q,
      or: () => q,
      order: () => q,
      range: async (from: number, to: number) => {
        reads++;
        return fail.table === table ? { data: null, error: { message: "boom" } } : { data: tables[table].slice(from, to + 1), error: null };
      },
      delete: () => ({
        in: async (_c: string, ids: unknown[]) => {
          calls.deletedMessages.push(...ids);
          return { error: null };
        },
      }),
    };
    return q;
  };
  const admin = {
    from: query,
    rpc: async (name: string, args: { p_venue_id: string }) => {
      calls.rpc.push([name, args]);
      return { error: fail.rpc === args.p_venue_id ? { message: "rpc failed" } : null };
    },
    auth: {
      admin: {
        listUsers: async () => (fail.listUsers ? { data: { users: [] }, error: { message: "no list" } } : { data: { users }, error: null }),
        deleteUser: async (uid: string) => {
          calls.deletedUsers.push(uid);
          return { error: null };
        },
      },
    },
  };
  const deleted = () => [...calls.rpc, ...calls.deletedUsers, ...calls.deletedMessages];
  return { admin, calls, deleted, reads: () => reads };
}

async function run(w: ReturnType<typeof world>, argv: string[], env: Record<string, string> = {}, url = URL_) {
  const logError = vi.fn();
  const r = await runCleanup({ admin: w.admin, url, argv, env, now: NOW, logError });
  return { ...r, errors: logError.mock.calls.flat().join("\n") };
}

const CONFIRM = "--confirm=abcref";

describe("AS-165 cleanup script safety", () => {
  it("test_AS_165_delete_without_run_tag_or_venue_list_is_refused_and_touches_nothing", async () => {
    const w = world();
    const r = await run(w, ["--delete", CONFIRM]);
    expect(r.code).toBe(2);
    expect(w.reads()).toBe(0);
    expect(w.deleted()).toEqual([]);
  });

  it("test_AS_165_delete_on_a_hosted_project_requires_the_matching_project_ref", async () => {
    for (const confirm of [[], ["--confirm=otherref"]]) {
      const w = world();
      const r = await run(w, ["--delete", `--tag=${TAG}`, ...confirm]);
      expect(r.code).toBe(2);
      expect(w.deleted()).toEqual([]);
    }
    const local = world();
    expect((await run(local, ["--delete", `--tag=${TAG}`], {}, "http://127.0.0.1:54321")).code).toBe(0);
    expect(local.calls.rpc).toHaveLength(1);
  });

  it("test_AS_165_bad_or_unknown_arguments_are_refused", async () => {
    for (const bad of ["--tag=.*", "--tag=", "--venues=", "--venues=abc", "--venue=x", "--min=abc", "--min=", "--max=0"]) {
      const w = world();
      const r = await run(w, ["--delete", CONFIRM, bad]);
      expect(r.code, bad).toBe(2);
      expect(w.deleted(), bad).toEqual([]);
    }
    const both = world();
    expect((await run(both, ["--delete", CONFIRM, `--tag=${TAG}`, `--venues=${id(6)}`])).code).toBe(2);
    expect(both.deleted()).toEqual([]);
  });

  it("test_AS_165_tagged_delete_removes_only_this_runs_data_through_the_atomic_rpc", async () => {
    const w = world();
    const r = await run(w, ["--delete", CONFIRM], { TEST_RUN_TAG: TAG });
    expect(r.code).toBe(0);
    expect(w.calls.rpc).toEqual([["cleanup_delete_venue", { p_venue_id: id(5) }]]);
    expect(w.calls.deletedUsers).toEqual(["t5"]);
    expect(w.calls.deletedMessages).toEqual(["m1"]);
  });

  it("test_AS_165_dry_run_without_tag_lists_only_test_owned_venues_and_deletes_nothing", async () => {
    const w = world();
    const r = await run(w, []);
    expect(r.code).toBe(0);
    expect(r.text).toContain("Test lokal vlasnika");
    for (const name of ["Testo Pizza", "F011 A kafana", "Caffe Bar Demo", "Test bez vlasnika", "pizza@gmail.com"]) expect(r.text).not.toContain(name);
    expect(w.deleted()).toEqual([]);
  });

  it("test_AS_165_explicit_venue_ids_delete_only_those_venues_and_their_test_accounts", async () => {
    const w = world();
    const r = await run(w, ["--delete", CONFIRM, `--venues=${id(4)},${id(6)}`]);
    expect(r.code).toBe(0);
    expect(w.calls.rpc.map(([, a]) => (a as { p_venue_id: string }).p_venue_id)).toEqual([id(4), id(6)]);
    expect(w.calls.deletedUsers).toEqual(["t4"]);
    expect(w.calls.deletedMessages).toEqual([]);
  });

  it("test_AS_165_explicit_ids_cannot_delete_the_demo_a_real_owners_venue_or_a_missing_one", async () => {
    for (const bad of [id(1), id(2), id(99)]) {
      const w = world();
      const r = await run(w, ["--delete", CONFIRM, `--venues=${id(4)},${bad}`]);
      expect(r.code, bad).toBe(2);
      expect(w.deleted(), bad).toEqual([]);
    }
  });

  it.each(["Kafana Sunce", "Testo Pizza", "Caffe test", "F011 kafana"])(
    "test_AS_057_explicit_ids_cannot_delete_an_ownerless_venue_that_does_not_look_like_a_test_%s",
    async (name) => {
      const w = world({}, [{ id: id(7), name, created_at: OLD }]);
      const r = await run(w, ["--delete", CONFIRM, `--venues=${id(6)},${id(7)}`]);
      expect(r.code).toBe(2);
      expect(r.errors).toContain("nema vlasnika");
      expect(w.deleted()).toEqual([]);
    },
  );

  it.each(["test-e2e-f154 lokal abc", "test f008 abc", "F011 test ab12cd"])("test_AS_057_explicit_ids_can_delete_an_ownerless_test_venue_%s", async (name) => {
    const w = world({}, [{ id: id(7), name, created_at: OLD }]);
    const r = await run(w, ["--delete", CONFIRM, `--venues=${id(7)}`]);
    expect(r.code).toBe(0);
    expect(w.calls.rpc.map(([, a]) => (a as { p_venue_id: string }).p_venue_id)).toEqual([id(7)]);
  });

  it("test_AS_165_more_items_than_the_maximum_deletes_nothing", async () => {
    const w = world();
    const r = await run(w, ["--delete", CONFIRM, `--tag=${TAG}`, "--max=2"]);
    expect(r.code).toBe(2);
    expect(w.deleted()).toEqual([]);
  });

  it.each([{ table: "profiles" }, { table: "contact_messages" }, { table: "venues" }, { listUsers: true }])(
    "test_AS_165_a_failed_read_%o_is_reported_and_nothing_is_deleted",
    async (fail) => {
      const w = world(fail);
      const r = await run(w, ["--delete", CONFIRM, `--tag=${TAG}`]);
      expect(r.code).toBe(2);
      expect(r.errors).toMatch(/boom|no list/);
      expect(w.deleted()).toEqual([]);
    },
  );

  it("test_AS_165_a_failed_venue_delete_keeps_that_venues_accounts_and_reports_failure", async () => {
    const w = world({ rpc: id(5) });
    const r = await run(w, ["--delete", CONFIRM, `--tag=${TAG}`]);
    expect(r.code).toBe(1);
    expect(r.errors).toContain("rpc failed");
    expect(w.calls.deletedUsers).toEqual([]);
  });

  it("test_AS_165_venue_delete_function_is_one_transaction_that_refuses_the_demo_and_is_service_role_only", () => {
    const sql = fs.readFileSync(path.resolve("supabase/migrations/20261231300000_test_data_safety.sql"), "utf8");
    const fn = sql.slice(sql.indexOf("function public.cleanup_delete_venue"));
    expect(fn).toMatch(/caffe bar demo[\s\S]*raise exception[\s\S]*delete from/);
    expect(fn).not.toMatch(/\bcommit\b/i);
    expect(fn).toMatch(/revoke all on function public\.cleanup_delete_venue\(uuid\) from public, anon, authenticated/);
    expect(fn).toMatch(/grant execute on function public\.cleanup_delete_venue\(uuid\) to service_role;/);
  });
});

describe("AS-032 throttle purge scope", () => {
  // Posljednja migracija koja definiše funkciju određuje šta purge briše.
  const dir = path.resolve("supabase/migrations");
  const latest = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => fs.readFileSync(path.join(dir, f), "utf8"))
    .filter((s) => s.includes("function public.auth_throttle_purge_test"))
    .at(-1)!;
  const pattern = new RegExp(/key ~ '([^']+)'/.exec(latest)![1]);

  it("test_AS_032_purge_pattern_spares_real_looking_keys", () => {
    for (const key of ["test.ana@gmail.com", "test-ana@firma.me", "test-pera", "test.x@example.invalid.com", "ana.test-1@example.invalid", "203.0.113.4"]) {
      expect(pattern.test(key), key).toBe(false);
    }
    expect(pattern.test("test-e2e-1@example.invalid")).toBe(true);
    expect(pattern.test("test.konobar@staff.qr-order-easy.invalid")).toBe(true);
    expect(latest).toMatch(/interval '1 day'/);
  });

  it("test_AS_032_test_runs_do_not_purge_a_hosted_project_without_explicit_opt_in", () => {
    expect(purgeAllowed(URL_, {})).toBe(false);
    expect(purgeAllowed(URL_, { E2E_ALLOW_LIVE_PURGE: "0" })).toBe(false);
    expect(purgeAllowed(URL_, { E2E_ALLOW_LIVE_PURGE: "1" })).toBe(true);
    expect(purgeAllowed("http://127.0.0.1:54321", {})).toBe(true);
    expect(purgeAllowed("http://localhost:54321", {})).toBe(true);
    expect(purgeAllowed(undefined, {})).toBe(false);
    expect(purgeAllowed("nije-url", {})).toBe(false);
  });
});
