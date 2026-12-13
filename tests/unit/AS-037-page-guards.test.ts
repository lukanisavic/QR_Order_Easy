import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src", "app");
const AREAS = ["admin", "panel", "osoblje"] as const;

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return pages(p);
    return n === "page.tsx" ? [p] : [];
  });
}

describe("zaštita po stranici (ne samo layout)", () => {
  for (const area of AREAS) {
    for (const file of pages(join(ROOT, area))) {
      const rel = relative(ROOT, file).replace(/\\/g, "/");
      it(`test_AS_037_${rel}_calls_requireRole_${area}_itself`, () => {
        const src = readFileSync(file, "utf8");
        // stranica koja samo ponovo izvozi drugu stranicu nasljeđuje njenu zaštitu
        if (/^import Page from "\.\.\/page";\s*export default Page;\s*$/m.test(src)) return;
        expect(src).toMatch(new RegExp(`await requireRole\\("${area}"\\)|<PageGuard area="${area}">`));
      });
    }
  }
  it("test_AS_037_walker_finds_the_known_pages", () => {
    const all = AREAS.flatMap((a) => pages(join(ROOT, a)));
    expect(all.length).toBeGreaterThanOrEqual(12);
  });
});
