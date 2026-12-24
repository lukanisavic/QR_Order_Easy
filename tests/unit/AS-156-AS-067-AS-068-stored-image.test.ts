import { describe, expect, it } from "vitest";
import { storedImagePath, storedImageUrl } from "@/lib/storage/stored-image";
import { resolveState } from "@/lib/guest/resolve";

const B = "https://proj.supabase.co";
const V = "11111111-1111-4111-8111-111111111111";


describe("F174 slike se čuvaju kao putanja", () => {
  it("test_AS_156_stored_logo_path_becomes_public_url_and_null_stays_null", () => {
    expect(storedImageUrl(`${V}/logo/x.png`, B)).toBe(`${B}/storage/v1/object/public/venue-images/${V}/logo/x.png`);
    expect(storedImageUrl(`${V}/logo/x.png`, `${B}/`)).toBe(`${B}/storage/v1/object/public/venue-images/${V}/logo/x.png`);
    expect(storedImageUrl(null, B)).toBeNull();
    expect(storedImageUrl(`${V}/logo/x.png`, "")).toBeNull();
  });
  it("test_AS_068_gallery_path_stays_relative_and_has_no_storage_object", () => {
    expect(storedImageUrl("/galerija/kafa.webp", B)).toBe("/galerija/kafa.webp");
    expect(storedImagePath("/galerija/kafa.webp")).toBeNull();
  });
  it("test_AS_156_foreign_or_malformed_values_are_never_rendered", () => {
    for (const bad of ["//evil.com/x.png", "https://evil/x", "http://evil/x", "/etc/passwd", "/galerija/../x.webp", "/galerija/a.png", "/galerija/A.webp", "/galerija/x/y.webp", "javascript:alert(1)", "data:image/png;base64,AAAA", "\\\\evil\\x", `${V}/../x.png`]) {
      expect(storedImageUrl(bad, B), bad).toBeNull();
    }
    expect(storedImageUrl("/galerija/kafa-sa-mlijekom.webp", B)).toBe("/galerija/kafa-sa-mlijekom.webp");
  });
  it("test_AS_067_storage_path_is_returned_for_deletion", () => {
    expect(storedImagePath(`${V}/categories/c-u.png`)).toBe(`${V}/categories/c-u.png`);
    expect(storedImagePath(null)).toBeNull();
    expect(storedImagePath("x/y.png")).toBeNull();
    expect(storedImagePath("http://elsewhere/img.png")).toBeNull();
  });
  it("test_AS_156_AS_067_guest_state_gets_public_urls_built_from_stored_paths", () => {
    const prev = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = B;
    try {
      const s = resolveState({
        table_is_active: true, venue_status: "active", venue_logo_url: `${V}/logo/x.png`,
        categories: [{ id: "c", name: "K", position: 1, image_url: "/galerija/kafa.webp" }, { id: "d", name: "L", position: 2, image_url: `${V}/categories/d-u.png` }, { id: "e", name: "M", position: 3, image_url: null }],
      });
      expect(s.kind).toBe("menu");
      if (s.kind !== "menu") return;
      expect(s.data.venue_logo_url).toBe(`${B}/storage/v1/object/public/venue-images/${V}/logo/x.png`);
      expect(s.data.categories.map((c) => c.image_url)).toEqual(["/galerija/kafa.webp", `${B}/storage/v1/object/public/venue-images/${V}/categories/d-u.png`, null]);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = prev;
    }
  });
});
