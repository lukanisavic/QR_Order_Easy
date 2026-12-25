// @vitest-environment node
// F208: privremeni superadmin iz e2e testova ima nasumičnu lozinku, a neuspjelo čišćenje se vidi.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cleanupAccounts, randomPassword } from "../helpers/e2e-accounts";

const dir = "tests/e2e";
const specs = readdirSync(dir)
  .filter((f) => f.endsWith(".spec.ts"))
  .map((f) => ({ f, src: readFileSync(join(dir, f), "utf8") }))
  .filter((s) => /["']superadmin["']/.test(s.src));

describe("AS-062 e2e superadmin nalozi", () => {
  it("test_AS_062_no_e2e_spec_creates_a_superadmin_with_a_password_written_in_the_repo", () => {
    expect(specs.length).toBeGreaterThanOrEqual(10);
    for (const { f, src } of specs) {
      expect(src, f).not.toMatch(/createUser\([^)]*password:\s*["'`]/);
      expect(src, f).not.toContain("Lozinka-123");
      expect(src, f).toMatch(/randomPassword|helpers\/guest-e2e/);
      expect(src, f).toMatch(/cleanupAccounts|\.cleanup\(\)/);
      expect(src, f).not.toMatch(/await \w+\.auth\.admin\.deleteUser/);
    }
    const fixture = readFileSync("tests/helpers/guest-e2e.ts", "utf8");
    expect(fixture).toContain("PASSWORD = randomPassword()");
    expect(fixture).toContain("await cleanupAccounts(");
  });

  it("test_AS_062_random_passwords_differ_and_fit_the_password_limits", () => {
    const [a, b] = [randomPassword(), randomPassword()];
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(20);
    expect(a.length).toBeLessThanOrEqual(72);
  });

  it("test_AS_062_a_failed_cleanup_step_is_reported_and_the_other_steps_still_run", async () => {
    const done: string[] = [];
    const del = (table: string) => ({
      delete: () => ({
        eq: async (_c: string, id: string) => {
          done.push(`${table}:${id}`);
          return { error: table === "venues" ? { message: "fk" } : null };
        },
      }),
    });
    const admin = {
      from: del,
      auth: {
        admin: {
          deleteUser: async (id: string) => {
            done.push(`user:${id}`);
            if (id === "u1") throw new Error("offline");
            return { error: { message: "denied" } };
          },
        },
      },
    };
    const failures = await cleanupAccounts(admin as never, { userIds: ["u1", "u2"], venueIds: ["v1"] });
    expect(failures).toEqual(["user u1: offline", "user u2: denied", "venue v1: fk"]);
    expect(done).toEqual(["profiles:u1", "profiles:u2", "user:u1", "user:u2", "venues:v1"]);
  });
});
