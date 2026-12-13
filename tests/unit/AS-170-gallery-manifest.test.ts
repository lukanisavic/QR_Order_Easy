// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { GALLERY, GALLERY_LICENSE, galleryUrl, isGalleryUrl, renderSources } from "@/lib/menu/gallery";

const dir = path.join(process.cwd(), "public", "galerija");
const izvori = readFileSync(path.join(dir, "IZVORI.md"), "utf8").replace(/\r\n/g, "\n");

describe("F031 galerija: licenca i izvor svake slike", () => {
  it("test_AS_170_gallery_has_about_16_categories_with_unique_keys_and_files", () => {
    expect(GALLERY.length).toBeGreaterThanOrEqual(15);
    expect(new Set(GALLERY.map((g) => g.key)).size).toBe(GALLERY.length);
    expect(new Set(GALLERY.map((g) => g.file)).size).toBe(GALLERY.length);
  });

  it("test_AS_170_every_image_records_author_source_link_and_a_commercial_free_license", () => {
    for (const g of GALLERY) {
      expect(g.author.trim(), g.key).not.toBe("");
      expect(g.sourceUrl, g.key).toMatch(/^https:\/\/unsplash\.com\/photos\/[\w-]+$/);
      expect(g.authorUrl, g.key).toMatch(/^https:\/\/unsplash\.com\/@[\w.-]+$/);
      expect(g.license, g.key).toBe(GALLERY_LICENSE);
    }
  });

  it("test_AS_170_IZVORI_md_lists_file_author_link_and_license_for_every_image_and_is_in_sync", () => {
    for (const g of GALLERY) {
      const row = izvori.split("\n").find((l) => l.startsWith(`| ${g.file} |`));
      expect(row, `${g.file} nije u IZVORI.md`).toBeTruthy();
      expect(row).toContain(g.author);
      expect(row).toContain(g.sourceUrl);
      expect(row).toContain("Unsplash License");
    }
    expect(izvori).toBe(renderSources());
  });

  it("test_AS_170_public_folder_contains_exactly_the_manifest_images_as_webp_up_to_800px", async () => {
    const files = readdirSync(dir).filter((f) => f !== "IZVORI.md").sort();
    expect(files).toEqual(GALLERY.map((g) => g.file).sort());
    for (const g of GALLERY) {
      const buf = readFileSync(path.join(dir, g.file));
      expect(buf.subarray(0, 4).toString("latin1"), g.file).toBe("RIFF");
      expect(buf.subarray(8, 12).toString("latin1"), g.file).toBe("WEBP");
      const meta = await sharp(buf).metadata();
      expect(meta.width, g.file).toBeLessThanOrEqual(800);
      expect(buf.length, g.file).toBeLessThan(300_000);
    }
  });

  it("test_AS_170_isGalleryUrl_accepts_only_known_relative_paths", () => {
    expect(isGalleryUrl(galleryUrl(GALLERY[0]))).toBe(true);
    expect(isGalleryUrl("https://evil.example/galerija/kafa.webp")).toBe(false);
    expect(isGalleryUrl("/galerija/../etc/passwd")).toBe(false);
    expect(isGalleryUrl(null)).toBe(false);
  });
});
