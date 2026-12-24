// @vitest-environment node
// F194 (iz F139): superadmin u aplikaciji NEMA akciju "obriši lokal"; jedino brisanje reda u venues je rollback
// neuspjele registracije (lokal tada još nema slika). Ako neko doda brisanje lokala, mora se pobrinuti i za Storage.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

describe("venue deletion and Storage images", () => {
  it("test_AS_046_only_registration_rollback_deletes_venue_rows_so_no_orphan_images_can_be_left", () => {
    const hits = walk("src")
      .filter((f) => /from\(\s*["']venues["']\s*\)\s*\.delete\(/.test(readFileSync(f, "utf8").replace(/\s+/g, " ")))
      .map((f) => f.replace(/\\/g, "/"));
    expect(hits).toEqual(["src/lib/auth/register-owner.ts"]);
  });
});
