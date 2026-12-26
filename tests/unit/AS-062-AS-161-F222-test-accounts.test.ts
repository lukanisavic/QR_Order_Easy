// @vitest-environment node
// F222: nalozi iz testova na živoj bazi nemaju lozinku zapisanu u repou, neuspjelo čišćenje se vidi (svuda).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { collectCleanup, loudCleanup } from "../helpers/loud-cleanup";

const read = (dir: string, filter: (name: string, src: string) => boolean) =>
  readdirSync(dir)
    .map((f) => ({ f: join(dir, f), src: /\.tsx?$/.test(f) ? readFileSync(join(dir, f), "utf8") : "" }))
    .filter((s) => s.src !== "" && filter(s.f, s.src));
const e2e = read("tests/e2e", (f) => f.endsWith(".spec.ts"));
// živi testovi: klijent sa pravim ključevima baze (liveOpts); AS-165 pomoćnik koristi samo lažni fetch
const live = read("tests/unit", (f, src) => /\bliveOpts\b/.test(src) && /nextEnv\.loadEnvConfig/.test(src) && !f.includes("F222"));
const all = [...e2e, ...live];
// F224: i skripte i pomoćni kod koji testovi koriste (perf, smoke, helpers), sa svim podfolderima.
const INFRA_DIRS = ["scripts", "tests/perf", "tests/smoke", "tests/helpers"];
const infra = INFRA_DIRS.flatMap((dir) =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.[cm]?[jt]sx?$/.test(f))
    .map((f) => ({ f: join(dir, f), src: readFileSync(join(dir, f), "utf8") })),
);

const ACCOUNT_CALL = /(createUser|registerOwner|createStaff|signInWithPassword|signUp|setStaffPassword|^login)$/;
const PASSWORD_FIELD = /password|^pw$/i;
// namjerno pogrešne ili prekratke vrijednosti: sa njima nalog ne nastaje i prijava mora pasti
const WRONG = new Set(["x", "kratko", "kratko1", "kratka", "Pogresna-123", "pogresna-lozinka", "Drugo-12345"]);

/** Tekstovi koji u izvoru služe kao lozinka naloga: polje password, konstanta lozinke ili .fill() u polje lozinke. */
function writtenPasswords(file: string, src: string, strict = false): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const literal = (e: ts.Node | undefined) => (e && (ts.isStringLiteralLike(e) || ts.isTemplateExpression(e)) ? e.getText(sf).slice(1, -1) : null);
  const check = (e: ts.Node | undefined) => {
    const v = literal(e);
    if (v !== null && v !== "" && !WRONG.has(v)) found.push(v);
  };
  const inAccountCall = (n: ts.Node) => {
    for (let p = n.parent; p; p = p.parent) if (ts.isCallExpression(p) && ACCOUNT_CALL.test(p.expression.getText(sf))) return true;
    return false;
  };
  const walk = (n: ts.Node) => {
    // strict (skripte i pomoćni kod): svako polje ili konstanta lozinke, ne samo u poznatim pozivima
    if (ts.isPropertyAssignment(n) && PASSWORD_FIELD.test(n.name.getText(sf)) && (strict || inAccountCall(n))) check(n.initializer);
    if (strict && ts.isVariableDeclaration(n) && /password|lozink/i.test(n.name.getText(sf))) check(n.initializer);
    if (ts.isVariableDeclaration(n) && /^(PASSWORD|STAFF_PASSWORD|NEW_PASSWORD|OLD|NEW|password|pw)$/.test(n.name.getText(sf))) check(n.initializer);
    if (ts.isCallExpression(n) && /Lozink|lozink/.test(n.expression.getText(sf)) && n.expression.getText(sf).endsWith(".fill")) check(n.arguments[0]);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return found;
}

/** Brisanja u finally / afterAll čija se greška niko ne pogleda. */
function silentCleanup(file: string, src: string): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const silent: string[] = [];
  const scan = (block: ts.Node) => {
    const walk = (n: ts.Node) => {
      if (ts.isAwaitExpression(n)) {
        const text = n.expression.getText(sf);
        const deletes = /\.delete\(\)|\.deleteUser\(|\.remove\(/.test(text) && !/^(step|expect|collectCleanup|loudCleanup)\b/.test(text);
        // rezultat mora biti upotrijebljen (provjera .error); goli `await ...delete()` ga baca
        if (deletes && ts.isExpressionStatement(n.parent)) silent.push(text.slice(0, 80));
      }
      ts.forEachChild(n, walk);
    };
    walk(block);
  };
  const find = (n: ts.Node) => {
    if (ts.isTryStatement(n) && n.finallyBlock) scan(n.finallyBlock);
    if (ts.isCallExpression(n) && /^after(All|Each)$/.test(n.expression.getText(sf)) && n.arguments[0]) scan(n.arguments[0]);
    ts.forEachChild(n, find);
  };
  find(sf);
  return silent;
}

describe("F222 test nalozi na živoj bazi", () => {
  it("test_AS_062_AS_161_no_e2e_or_live_test_uses_a_password_written_in_the_repo", () => {
    expect(e2e.length).toBeGreaterThan(60);
    expect(live.length).toBeGreaterThan(50);
    const offenders = all.flatMap(({ f, src }) => writtenPasswords(f, src).map((p) => `${f}: ${p}`));
    expect(offenders).toEqual([]);
  });

  it("test_AS_062_no_script_perf_smoke_or_helper_file_has_a_password_written_in_the_repo", () => {
    for (const dir of INFRA_DIRS) expect(infra.filter((s) => s.f.startsWith(join(dir))).length, dir).toBeGreaterThan(0);
    expect(infra.map((s) => s.f)).toContain(join("scripts", "check-prerender-warnings.mjs"));
    expect(infra.flatMap(({ f, src }) => writtenPasswords(f, src, true).map((p) => `${f}: ${p}`))).toEqual([]);
    expect(writtenPasswords("x.mjs", 'const adminPassword = "Tajna-1234"; mk({ password: "Tajna-5678" });', true)).toHaveLength(2);
  });

  it("test_AS_062_the_password_scan_catches_literals_and_templates", () => {
    const bad = 'const pw = "Lozinka-123"; a.createUser({ password: `Pw-${s}-Aa1!` }); page.getByLabel("Lozinka").fill("Tajna-1234");';
    expect(writtenPasswords("x.ts", bad)).toHaveLength(3);
  });

  it("test_AS_062_no_cleanup_in_e2e_or_live_tests_drops_the_delete_error", () => {
    const offenders = all.flatMap(({ f, src }) => silentCleanup(f, src).map((c) => `${f}: ${c}`));
    expect(offenders).toEqual([]);
    expect(silentCleanup("x.ts", 'afterAll(async () => { await admin.from("venues").delete().eq("id", v); });')).toHaveLength(1);
    expect(silentCleanup("x.ts", 'try {} finally { await admin.auth.admin.deleteUser(id); }')).toHaveLength(1);
  });

  it("test_AS_062_a_failed_cleanup_step_is_reported_and_the_remaining_steps_still_run", async () => {
    const done: string[] = [];
    const op = (name: string, error: { message: string; code?: string } | null) =>
      Promise.resolve().then(() => {
        done.push(name);
        return { data: null, error };
      });
    const failures = await collectCleanup(async (step) => {
      await step(op("venue", { message: "fk" }));
      await step(Promise.reject<{ error: null }>(new Error("offline")));
      await step(op("gone", { message: "User not found", code: "user_not_found" }));
      await step(op("last", null));
    });
    expect(failures).toEqual(["korak 1: fk", "korak 2: offline"]);
    expect(done).toEqual(["venue", "gone", "last"]);
  });

  it("test_AS_062_a_failed_cleanup_fails_the_live_test_file", async () => {
    await expect(loudCleanup(async (step) => void (await step(Promise.resolve({ error: { message: "denied" } }))))).rejects.toThrow("denied");
    await expect(loudCleanup(async (step) => void (await step(Promise.resolve({ error: null }))))).resolves.toBeUndefined();
    await expect(
      loudCleanup(async () => {
        throw new Error("puklo");
      }),
    ).rejects.toThrow("puklo");
  });
});
