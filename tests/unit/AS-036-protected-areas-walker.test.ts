// @vitest-environment node
// F199 (FU-6): svaka nova oblast koja traži prijavu mora biti i u proxy zaštiti (preusmjerenje, živa sesija, matcher).
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import { config } from "@/proxy";
import { LIVE_SESSION_PREFIXES, PROTECTED_PREFIXES, isProtectedPath, requiresLiveSession } from "@/lib/supabase/route-guard";

const APP = join(process.cwd(), "src", "app");
const GUARDED = /\brequireRole\(|<PageGuard\b/;

/** URL putanje (prvi segment) svih foldera u src/app čiji kod zahtijeva ulogu. Grupe "(x)" nisu dio adrese. */
function guardedAreas(): string[] {
  const areas = new Set<string>();
  const files = readdirSync(APP, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    if (!GUARDED.test(readFileSync(join(APP, f), "utf8"))) continue;
    const segments = relative(APP, join(APP, f)).split(sep).slice(0, -1).filter((s) => !/^\(.*\)$/.test(s));
    areas.add(`/${segments[0] ?? ""}`);
  }
  return [...areas].sort();
}

describe("AS-036 zaštićene oblasti", () => {
  it("test_AS_036_every_app_folder_that_requires_a_role_is_protected_by_the_proxy", () => {
    const areas = guardedAreas();
    expect(areas).toEqual(expect.arrayContaining(["/admin", "/osoblje", "/panel"]));
    for (const a of areas) expect(isProtectedPath(`${a}/x`), a).toBe(true);
  });

  it("test_AS_036_account_page_checks_the_live_session_and_the_proxy_sees_its_asset_like_paths", () => {
    expect(requiresLiveSession("/nalog")).toBe(true);
    for (const p of PROTECTED_PREFIXES) {
      expect(LIVE_SESSION_PREFIXES, p).toContain(p);
      expect(unstable_doesMiddlewareMatch({ config, url: `${p}/x.png` }), p).toBe(true);
    }
    for (const u of ["/nalog.png", "/nalozi/x.png"]) expect(unstable_doesMiddlewareMatch({ config, url: u }), u).toBe(false);
  });
});
