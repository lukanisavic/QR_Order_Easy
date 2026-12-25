// F207 (M9 scrutiny 2, FU-F): slika koju baza možda pokazuje se nikad ne briše.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmCategoryImage, type ImageDeps } from "@/lib/menu/category-image";
import { uploadCategoryImageDirect, type DirectUploadDeps } from "@/lib/menu/category-image-client";
import { selectGalleryImage } from "@/lib/menu/category-gallery";
import { buildImageDeps } from "@/lib/menu/image-deps";
import { confirmVenueLogo, type LogoDeps } from "@/lib/venue/settings";
import { uploadLogoDirect, type LogoUploadDeps } from "@/lib/venue/logo-client";

const sentry = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: sentry, captureMessage: vi.fn(), flush: vi.fn() }));

const V = "22222222-2222-4222-8222-222222222222";
const uuid = (c: string) => `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`;
const CAT = uuid("1");
const img = (file: string, cat = CAT) => `${V}/categories/${cat}-${uuid(file)}.webp`;
const [OLD, MINE, STRAY, FRESH, OTHER] = [img("a"), img("b"), img("c"), img("d"), img("e", uuid("2"))];
const WEBP = Uint8Array.from([...Buffer.from("RIFF"), 1, 0, 0, 0, ...Buffer.from("WEBP")]);
const NOW = Date.parse("2026-12-25T12:00:00Z");
const OLD_DATE = "2026-12-25T10:00:00Z";

const fd = () => {
  const f = new FormData();
  f.set("categoryId", CAT);
  f.set("file", new File(["x"], "a.png", { type: "image/png" }));
  return f;
};
const blob = new Blob(["w"], { type: "image/webp" });
const upload = { compress: async () => ({ ok: true as const, blob }), storageUpload: async () => ({ error: null }), newId: () => "id" };

/** Lažni red kategorije + bucket. */
function fake(over: Partial<ImageDeps> = {}) {
  const db = { row: OLD as string | null };
  const removed: string[] = [];
  const reported = vi.fn();
  const d: ImageDeps = {
    actor: async () => ({ venueId: V }),
    categoryExists: async () => true,
    download: async () => WEBP,
    publicUrl: (p) => p,
    currentUrl: async () => db.row,
    setImageUrl: async (_v, _id, url) => {
      db.row = url;
      return { data: [{ id: CAT }], error: null };
    },
    removeObject: async (p) => void removed.push(p),
    pathFromUrl: (u) => (u.startsWith("/") ? null : u),
    referencedPaths: async () => new Set([db.row, OTHER].filter(Boolean) as string[]),
    listImageObjects: async () => [
      { path: OLD, createdAt: OLD_DATE },
      { path: MINE, createdAt: OLD_DATE },
      { path: STRAY, createdAt: OLD_DATE },
      { path: OTHER, createdAt: OLD_DATE },
      { path: FRESH, createdAt: "2026-12-25T11:55:00Z" },
      { path: `${V}/categories/rucno.webp`, createdAt: OLD_DATE },
    ],
    now: () => NOW,
    reportError: reported,
    ...over,
  };
  return { d, db, removed, reported };
}

describe("F207 klijent briše samo kad server sigurno odbije sadržaj", () => {
  const answers = ["generic", "imageRequired", "forbidden", "notFound"] as const;

  it("test_AS_067_category_upload_keeps_file_on_lost_or_generic_answer", async () => {
    const remove = vi.fn(async () => {});
    for (const error of answers) {
      const d: DirectUploadDeps = { ...upload, storageRemove: remove, confirm: async () => ({ ok: false, error }) };
      expect(await uploadCategoryImageDirect(d, V, fd())).toEqual({ ok: false, error });
    }
    const thrown: DirectUploadDeps = { ...upload, storageRemove: remove, confirm: async () => Promise.reject(new Error("net")) };
    expect(await uploadCategoryImageDirect(thrown, V, fd())).toEqual({ ok: false, error: "generic" });
    expect(remove).not.toHaveBeenCalled();
  });

  it("test_AS_156_logo_upload_keeps_file_on_generic_answer", async () => {
    const remove = vi.fn(async () => {});
    for (const error of answers) {
      const d: LogoUploadDeps = { ...upload, storageRemove: remove, confirm: async () => ({ ok: false, error }) };
      expect(await uploadLogoDirect(d, V, new Blob(["x"], { type: "image/png" }))).toEqual({ ok: false, error });
    }
    expect(remove).not.toHaveBeenCalled();
  });

  it("test_AS_067_AS_156_definite_validation_refusal_still_removes_the_upload", async () => {
    for (const error of ["imageTooLarge", "imageBadType"] as const) {
      const remove = vi.fn(async () => {});
      await uploadCategoryImageDirect({ ...upload, storageRemove: remove, confirm: async () => ({ ok: false, error }) }, V, fd());
      await uploadLogoDirect({ ...upload, storageRemove: remove, confirm: async () => ({ ok: false, error }) }, V, new Blob(["x"]));
      expect(remove).toHaveBeenCalledTimes(2);
    }
  });
});

describe("F207 server ne briše sliku kategorije koju baza možda pokazuje", () => {
  it("test_AS_067_write_that_committed_but_lost_its_answer_keeps_the_new_image", async () => {
    const f = fake();
    f.d.setImageUrl = async (_v, _id, url) => {
      f.db.row = url;
      return { data: null, error: new Error("timeout") };
    };
    expect(await confirmCategoryImage(f.d, CAT, MINE)).toEqual({ ok: false, error: "generic" });
    expect(f.removed).toEqual([]);
  });

  it("test_AS_067_failed_write_leaves_the_upload_because_the_write_may_still_be_running", async () => {
    const f = fake({ setImageUrl: async () => ({ data: null, error: new Error("timeout") }) });
    expect(await confirmCategoryImage(f.d, CAT, MINE)).toEqual({ ok: false, error: "generic" });
    expect(f.removed).toEqual([]);
  });

  it("test_AS_156_failed_logo_write_leaves_the_upload_because_the_write_may_still_be_running", async () => {
    const removed: string[] = [];
    const path = `${V}/logo/${uuid("b")}.webp`;
    const d: LogoDeps = {
      actor: async () => ({ venueId: V }),
      download: async () => WEBP,
      publicUrl: (p) => p,
      currentUrl: async () => null,
      setLogoUrl: async () => ({ data: null, error: new Error("timeout") }),
      removeObject: async (p) => void removed.push(p),
      pathFromUrl: (u) => u,
    };
    expect(await confirmVenueLogo(d, path)).toEqual({ ok: false, error: "generic" });
    expect(removed).toEqual([]);
  });

  it("test_AS_067_repeated_confirm_of_a_saved_path_never_removes_it", async () => {
    const zero = fake({ setImageUrl: async () => ({ data: [], error: null }) });
    zero.db.row = MINE;
    expect(await confirmCategoryImage(zero.d, CAT, MINE)).toEqual({ ok: false, error: "notFound" });
    const bad = fake({ download: async () => Uint8Array.from([1, 2, 3]) });
    bad.db.row = MINE;
    expect(await confirmCategoryImage(bad.d, CAT, MINE)).toEqual({ ok: false, error: "imageBadType" });
    expect([...zero.removed, ...bad.removed]).toEqual([]);
  });

  it("test_AS_067_old_image_still_referenced_by_an_overlapping_confirm_is_kept", async () => {
    const f = fake({ listImageObjects: async () => [] });
    f.d.setImageUrl = async () => ({ data: [{ id: CAT }], error: null }); // red i dalje pokazuje na OLD
    expect((await confirmCategoryImage(f.d, CAT, MINE)).ok).toBe(true);
    expect(f.removed).toEqual([]);
  });

  it("test_AS_067_confirm_sweeps_only_old_unreferenced_category_images", async () => {
    const f = fake();
    expect((await confirmCategoryImage(f.d, CAT, MINE)).ok).toBe(true);
    expect([...new Set(f.removed)].sort()).toEqual([OLD, STRAY]);
  });

  it("test_AS_067_sweep_deletes_nothing_when_references_are_unreadable_or_invisible", async () => {
    const boom = new Error("read");
    const broken = fake({ currentUrl: async () => Promise.reject(boom), referencedPaths: async () => Promise.reject(boom) });
    expect((await confirmCategoryImage(broken.d, CAT, MINE)).ok).toBe(true);
    const hidden = fake({ currentUrl: async () => null, referencedPaths: async () => new Set() });
    expect((await confirmCategoryImage(hidden.d, CAT, MINE)).ok).toBe(true);
    expect([...broken.removed, ...hidden.removed]).toEqual([]);
    expect(broken.reported).toHaveBeenCalledWith(boom);
  });

  it("test_AS_067_list_error_is_reported_and_the_saved_image_stays_ok", async () => {
    const boom = new Error("list");
    const f = fake({ listImageObjects: async () => Promise.reject(boom) });
    expect((await confirmCategoryImage(f.d, CAT, MINE)).ok).toBe(true);
    expect(f.reported).toHaveBeenCalledWith(boom);
  });

  it("test_AS_067_gallery_choice_still_works_when_the_old_image_cannot_be_read", async () => {
    const f = fake({ currentUrl: async () => Promise.reject(new Error("read")) });
    expect((await selectGalleryImage(f.d, CAT, "kafa")).ok).toBe(true);
    expect(f.removed).toEqual([]);
    expect(f.reported).toHaveBeenCalled();
  });
});

describe("F207 stvarne zavisnosti za slike kategorija", () => {
  beforeEach(() => sentry.mockClear());

  type Rows = { data: { image_url: string }[] | null; count: number | null; error: unknown };
  const client = (rows: Rows, listing: { data: unknown; error: unknown }) => {
    const q = { eq: () => q, not: async () => rows, maybeSingle: async () => ({ data: null, error: { code: "57014" } }) };
    return {
      storage: { from: () => ({ list: async () => listing }) },
      from: () => ({ select: () => q }),
    } as never;
  };
  const deps = (rows: Rows, listing = { data: [] as unknown, error: null as unknown }) => buildImageDeps(client(rows, listing), async () => ({ venueId: V }));

  it("test_AS_067_referenced_list_must_be_complete", async () => {
    expect(await deps({ data: [{ image_url: MINE }, { image_url: "/galerija/kafa.webp" }], count: 2, error: null }).referencedPaths!(V)).toEqual(new Set([MINE]));
    await expect(deps({ data: [{ image_url: MINE }], count: 2, error: null }).referencedPaths!(V)).rejects.toThrow();
    await expect(deps({ data: [], count: null, error: null }).referencedPaths!(V)).rejects.toThrow();
    await expect(deps({ data: null, count: null, error: new Error("db") }).referencedPaths!(V)).rejects.toThrow("db");
  });

  it("test_AS_067_lists_category_folder_and_read_errors_are_thrown_and_reported_without_details", async () => {
    const d = deps({ data: [], count: 0, error: null }, { data: [{ name: "a.webp", created_at: OLD_DATE }, { name: "b.webp" }], error: null });
    expect(await d.listImageObjects!(V)).toEqual([
      { path: `${V}/categories/a.webp`, createdAt: OLD_DATE },
      { path: `${V}/categories/b.webp`, createdAt: null },
    ]);
    await expect(deps({ data: [], count: 0, error: null }, { data: null, error: new Error("ls") }).listImageObjects!(V)).rejects.toThrow("ls");
    await expect(d.currentUrl(V, CAT)).rejects.toEqual({ code: "57014" });
    d.reportError!({ code: "57014", message: "tajna" });
    expect(sentry.mock.calls[0][0].message).toBe("category image cleanup failed");
    expect(sentry.mock.calls[0][1].tags).toMatchObject({ error_code: "57014" });
  });
});
