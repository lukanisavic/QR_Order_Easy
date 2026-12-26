// @vitest-environment node
// F224 (AS-062): skripta za provjeru prerendera ne smije praviti naloge s poznatom lozinkom niti ih ostavljati u bazi.
// Baza je ovdje uvijek lažna: ništa se ne povezuje ni na živu ni na lokalnu.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createStopper, createTestData, randomPassword, remoteDbRefusal } from "../../scripts/prerender-data.mjs";

const script = resolve("scripts/check-prerender-warnings.mjs");

/**
 * Skripta se pokreće u praznom folderu (nema .env), a njen port je već zauzet: i kad bi zaštita bila pokvarena,
 * stala bi na portu prije nego što išta napravi.
 */
async function runScript(env: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "prerender-guard-"));
  const server = net.createServer((s) => s.destroy());
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = String((server.address() as net.AddressInfo).port);
  try {
    const clean: NodeJS.ProcessEnv = { ...process.env };
    delete clean.CHECK_ALLOW_REMOTE_DB;
    delete clean.NEXT_PUBLIC_SUPABASE_URL;
    const child = spawn(process.execPath, [script], {
      cwd: dir,
      env: { ...clean, CHECK_PORT: port, CHECK_SKIP_BUILD: "1", SUPABASE_SECRET_KEY: "fake", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fake", ...env },
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    const code = await new Promise<number | null>((r) => child.on("close", r));
    return { code, out };
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

type Fail = { profiles?: boolean; users?: boolean; venues?: boolean; throws?: boolean };

function fakeAdmin(fail: Fail = {}, gate: Promise<void> = Promise.resolve()) {
  const log: string[] = [];
  const result = (failed: boolean | undefined, what: string) => {
    log.push(what);
    if (failed && fail.throws) return Promise.reject(new Error("offline"));
    return Promise.resolve({ error: failed ? { message: `denied ${what}` } : null });
  };
  let n = 0;
  const admin = {
    from: (table: "profiles" | "venues") => ({
      insert: (row: { id?: string }) => {
        if (table === "venues") return { select: () => ({ single: async () => ({ data: { id: "v1" }, error: null }) }) };
        log.push(`insert profile ${row.id}`);
        return Promise.resolve({ error: null });
      },
      delete: () => ({ eq: (_c: string, id: string) => result(fail[table], `delete ${table} ${id}`) }),
    }),
    auth: {
      admin: {
        createUser: async () => {
          await gate;
          const id = `u${++n}`;
          log.push(`create ${id}`);
          return { data: { user: { id } }, error: null };
        },
        deleteUser: (id: string) => result(fail.users, `delete user ${id}`),
      },
    },
  };
  return { admin, log };
}

const account = (email: string) => ({ email, password: randomPassword(), profile: { role: "superadmin" } });

describe("AS-062 check-prerender-warnings ne ugrožava bazu", () => {
  it("test_AS_062_test_accounts_get_a_new_random_password", () => {
    const a = randomPassword();
    expect(a).not.toBe(randomPassword());
    expect(a.length).toBeGreaterThanOrEqual(24);
    const src = readFileSync(script, "utf8");
    expect(src).toMatch(/const password = randomPassword\(\)/);
    expect(src).not.toContain("Lozinka-123");
  });

  it.each(["https://fakeref.supabase.co", "http://127.0.0.1.evil.com:54321", "http://127.0.0.1@evil.com", "localhost:54321", ""])(
    "test_AS_062_script_refuses_a_database_that_is_not_local '%s'",
    async (url) => {
      const r = await runScript({ NEXT_PUBLIC_SUPABASE_URL: url });
      expect(r.code).toBe(1);
      expect(r.out).toContain("Odbijeno");
      expect(r.out).not.toContain("zauzet");
    },
  );

  it.each([
    ["a local database", { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }],
    ["a remote one with explicit permission", { NEXT_PUBLIC_SUPABASE_URL: "https://fakeref.supabase.co", CHECK_ALLOW_REMOTE_DB: "1" }],
  ] as [string, Record<string, string>][])("test_AS_062_script_goes_past_the_guard_for %s", async (_name, env) => {
    const r = await runScript(env);
    expect(r.out).not.toContain("Odbijeno");
    expect(r.out).toContain("zauzet"); // stiglo se do provjere porta
    expect(r.code).toBe(1);
  });

  it("test_AS_062_only_the_exact_permission_opens_a_remote_database", () => {
    expect(remoteDbRefusal(undefined, false)).toContain("Odbijeno");
    expect(remoteDbRefusal("http://localhost:54321", false)).toBeNull();
    expect(remoteDbRefusal("http://[::1]:54321", false)).toBeNull();
    expect(remoteDbRefusal("https://fakeref.supabase.co", true)).toBeNull();
  });

  it.each([
    ["profiles", { profiles: true }],
    ["users", { users: true }],
    ["venues", { venues: true }],
    ["users that throw", { users: true, throws: true }],
  ] as [string, Fail][])("test_AS_062_a_failed_delete_is_reported_and_the_rest_still_runs: %s", async (_name, fail) => {
    const { admin, log } = fakeAdmin(fail);
    const data = createTestData(admin);
    await data.createVenue({ name: "x" });
    await data.createAccount(account("a@example.invalid"));
    await data.createAccount(account("b@example.invalid"));
    expect((await data.remove()).length).toBeGreaterThan(0);
    for (const what of ["delete profiles u1", "delete profiles u2", "delete user u1", "delete user u2", "delete venues v1"]) expect(log).toContain(what);
  });

  it("test_AS_062_an_interrupt_waits_for_the_account_being_created_and_deletes_it", async () => {
    let release!: () => void;
    const { admin, log } = fakeAdmin({}, new Promise<void>((r) => (release = r)));
    const data = createTestData(admin);
    const creating = data.createAccount(account("a@example.invalid"));
    const closed: string[] = [];
    const codes: number[] = [];
    const stopper = createStopper({ current: () => ({ data, closers: [() => closed.push("dev")] }), exit: (c) => codes.push(c), log: () => {} });
    const stopping = stopper.stop("SIGINT");
    void stopper.stop("SIGINT"); // drugi Ctrl+C ne prekida čišćenje
    expect(codes).toEqual([]);
    await expect(data.createAccount(account("b@example.invalid"))).rejects.toThrow("čišćenje");
    release();
    await Promise.all([creating, stopping]);
    expect(log.indexOf("delete user u1")).toBeGreaterThan(log.indexOf("create u1"));
    expect(log).toContain("delete profiles u1");
    expect(closed).toEqual(["dev"]);
    expect(codes).toEqual([130]);
  });

  it("test_AS_062_an_interrupt_reports_a_failed_delete_and_exits_non_zero", async () => {
    const { admin } = fakeAdmin({ users: true });
    const data = createTestData(admin);
    await data.createAccount(account("a@example.invalid"));
    const messages: string[] = [];
    const codes: number[] = [];
    await createStopper({ current: () => ({ data }), exit: (c) => codes.push(c), log: (m) => messages.push(m) }).stop("SIGTERM");
    expect(codes).toEqual([143]);
    expect(messages.join("\n")).toContain("denied delete user u1");
  });

  it("test_AS_062_script_wires_interrupts_and_failures_to_the_cleanup", () => {
    const src = readFileSync(script, "utf8");
    // Playwright inače sam izlazi na Ctrl+C i preskoči brisanje
    expect(src).toMatch(/chromium\.launch\(\{ handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false \}\)/);
    expect(src).toMatch(/process\.on\("SIGINT", \(\) => void stopper\.stop\("SIGINT"\)\)/);
    expect(src).toMatch(/const failures = await testData\.remove\(\);\s*if \(failures\.length\) problems\.push\(/);
  });
});
