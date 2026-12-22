// F174 (AS-068): SQL lista galerije u CHECK-u mora biti jednaka ključevima iz src/lib/menu/gallery.ts.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GALLERY } from "@/lib/menu/gallery";

describe("AS-068 galerija: SQL bijela lista == gallery.ts", () => {
  it("test_AS_068_sql_gallery_whitelist_equals_gallery_ts_keys", () => {
    const dir = join(process.cwd(), "supabase", "migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql") && readFileSync(join(dir, f), "utf8").includes("categories_image_url_check")).sort();
    const last = readFileSync(join(dir, files[files.length - 1]), "utf8");
    const m = last.match(/\^\/galerija\/\(([^)]*)\)\\\.webp\$/);
    expect(m, "galerija obrazac u zadnjoj migraciji").not.toBeNull();
    const sqlKeys = m![1].split("|").sort();
    expect(sqlKeys).toEqual(GALLERY.map((g) => g.key).sort());
  });
});
