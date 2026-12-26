/**
 * F209 (AS-119): poslije otpremanja aplikacija zatraži iste varijante slike koje meni gosta traži, da prvi gost ne plaća
 * obradu. Zagrijavanje se ne čeka i ne može pokvariti snimanje.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ImageConfigContext } from "next/dist/shared/lib/image-config-context.shared-runtime";
import { imageConfigDefault } from "next/dist/shared/lib/image-config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  upload: vi.fn(),
  confirmCategory: vi.fn(),
  confirmLogo: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: () => ({ upload: m.upload, remove: vi.fn() }) } }) }));
vi.mock("@/lib/menu/image-compress", () => ({ compressImage: async () => ({ ok: true, blob: new Blob(["w"], { type: "image/webp" }) }) }));
vi.mock("@/app/panel/kategorije/actions", () => ({ createCategoryAction: vi.fn(), deleteCategoryAction: vi.fn(), renameCategoryAction: vi.fn(), reorderCategoriesAction: vi.fn(), categoryProductCountAction: vi.fn() }));
vi.mock("@/app/panel/kategorije/image-action", () => ({ selectGalleryImageAction: vi.fn(), confirmCategoryImageAction: m.confirmCategory }));
vi.mock("@/app/panel/podesavanja/actions", () => ({ updateVenueSettingsAction: vi.fn(), confirmVenueLogoAction: m.confirmLogo, removeVenueLogoAction: vi.fn() }));

import { CategoryCardImage } from "@/components/guest/category-card-image";
import { LogoImage } from "@/components/guest/logo-image";
import { CategoriesPanel } from "@/components/panel/categories-panel";
import { VenueSettingsForm } from "@/components/panel/venue-settings-form";
import { CATEGORY_IMAGE_SIZES, guestImageUrls, warmGuestImage } from "@/lib/guest/image-variants";
import { storedImageUrl } from "@/lib/storage/stored-image";

const SUPABASE = "https://abc.supabase.co";
/** Isto kao u next.config.ts (test ispod to provjerava). */
const OPTIMIZER = { imageSizes: [32, 48, 64, 96, 128, 224, 256, 384], qualities: [50, 75] };
const V = "11111111-1111-4111-8111-111111111111";

/** Slika koja se nikad ne učita (spora obrada): pamti samo tražene adrese. */
let requested: string[] = [];
class SlowImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(url: string) {
    requested.push(url);
  }
}

beforeEach(() => {
  requested = [];
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE);
  vi.stubGlobal("Image", SlowImage);
  URL.createObjectURL = vi.fn(() => "blob:p");
  URL.revokeObjectURL = vi.fn();
  m.upload.mockResolvedValue({ error: null });
  m.confirmCategory.mockResolvedValue({ ok: true, url: "u" });
  m.confirmLogo.mockResolvedValue({ ok: true, url: "u" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  for (const f of [m.upload, m.confirmCategory, m.confirmLogo, m.toast.success, m.toast.error]) f.mockReset();
});

const wrap = (ui: React.ReactNode) => <NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>;
const png = () => new File(["x"], "a.png", { type: "image/png" });

async function uploadCategoryImage() {
  render(wrap(<CategoriesPanel categories={[{ id: "c1", name: "Pića", productCount: 0, imageUrl: null }]} venueId={V} />));
  fireEvent.click(screen.getByRole("button", { name: "Slika kategorije Pića" }));
  fireEvent.change(await screen.findByLabelText("Datoteka slike"), { target: { files: [png()] } });
  fireEvent.click(await screen.findByRole("button", { name: "Sačuvaj sliku" }));
}
function uploadLogo() {
  render(wrap(<VenueSettingsForm venueId={V} name="Kafić" logoUrl={null} brandColor={null} />));
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [png()] } });
}
const uploadedPublicUrl = () => storedImageUrl(m.upload.mock.calls[0][0] as string)!;

/** Menija gosta `srcset`, sa podešavanjima optimizatora kao u next.config.ts. */
function menuSrcset(ui: React.ReactNode): { url: string; size: number; unit: string }[] {
  const { container } = render(<ImageConfigContext.Provider value={{ ...imageConfigDefault, ...OPTIMIZER }}>{ui}</ImageConfigContext.Provider>);
  return container
    .querySelector("img")!
    .getAttribute("srcset")!
    .split(", ")
    .map((entry) => {
      const [url, size] = entry.split(" ");
      return { url, size: Number(size.slice(0, -1)), unit: size.slice(-1) };
    });
}

const pick = (set: { url: string; size: number }[], need: number) => set.filter((e) => e.size >= need).sort((a, b) => a.size - b.size)[0].url;

describe("AS-119 F209: zagrijane adrese su one koje meni traži", () => {
  const src = `${SUPABASE}/storage/v1/object/public/venue-images/${V}/categories/a.webp`;

  it("test_AS_119_warmed_category_urls_are_exactly_what_phones_and_tablets_pick_from_the_menu", () => {
    const set = menuSrcset(<CategoryCardImage src={src} priority fallback={null} onBroken={() => {}} onLoaded={() => {}} />);
    // atribut sizes: 72 px na telefonu i 128 px od 640 px širine; preglednik uzima najmanju dovoljnu širinu
    const picked = [72 * 2, 72 * 2.625, 72 * 3, 72 * 3.5, 128 * 2, 128 * 3].map((need) => pick(set, need));
    expect([...new Set(picked)].sort()).toEqual(guestImageUrls("category", src).sort());
  });

  // F228: krug je oko 88 px; 224 px je 2,55 px po CSS pikselu (oštro), a 384 px na DPR 3 ne staje u 3 s
  it.each([2, 2.625, 3])("test_AS_119_phone_with_dpr_%s_downloads_the_224px_category_image_not_the_384px_one", (dpr) => {
    expect(CATEGORY_IMAGE_SIZES).toBe("(min-width: 640px) 128px, 72px");
    const set = menuSrcset(<CategoryCardImage src={src} priority fallback={null} onBroken={() => {}} onLoaded={() => {}} />);
    const url = new URL(pick(set, 72 * dpr), "http://x");
    expect([url.searchParams.get("w"), url.searchParams.get("q")]).toEqual(["224", "50"]);
  });

  it("test_AS_119_warmed_logo_urls_are_exactly_the_menu_logo_srcset", () => {
    const set = menuSrcset(<LogoImage src={src} alt="logo" />);
    expect(set.map((e) => e.unit)).toEqual(["x", "x"]);
    expect(set.map((e) => e.url).sort()).toEqual(guestImageUrls("logo", src).sort());
  });

  it("test_AS_119_optimizer_config_has_the_widths_and_format_that_the_warm_up_assumes", () => {
    const config = readFileSync(path.resolve(import.meta.dirname, "../../next.config.ts"), "utf8");
    expect(config).not.toMatch(/deviceSizes|formats|loaderFile/);
    expect(config).toContain(`imageSizes: [${OPTIMIZER.imageSizes.join(", ")}],`);
    expect(config).toContain("qualities: [50, 75]");
  });
});

describe("AS-119 F209: zagrijavanje poslije otpremanja", () => {
  it("test_AS_119_category_upload_warms_the_menu_variants_and_save_does_not_wait_for_them", async () => {
    await uploadCategoryImage();
    await waitFor(() => expect(requested).toHaveLength(3));
    expect(requested.sort()).toEqual(guestImageUrls("category", uploadedPublicUrl()).sort());
    // slike se nikad ne učitaju, a snimanje je svejedno završeno (dijalog zatvoren)
    await waitFor(() => expect(screen.queryByLabelText("Datoteka slike")).toBeNull());
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it("test_AS_119_logo_upload_warms_the_menu_variants_and_save_does_not_wait_for_them", async () => {
    uploadLogo();
    await waitFor(() => expect(m.toast.success).toHaveBeenCalled());
    expect(requested.sort()).toEqual(guestImageUrls("logo", uploadedPublicUrl()).sort());
    await waitFor(() => expect(screen.getByRole("button", { name: "Sačuvaj" })).toBeEnabled());
  });

  it("test_AS_119_a_failing_warm_up_never_fails_the_save", async () => {
    vi.stubGlobal("Image", class {
      constructor() {
        throw new Error("nema slike");
      }
    });
    uploadLogo();
    await waitFor(() => expect(m.toast.success).toHaveBeenCalled());
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it("test_AS_119_refused_upload_warms_nothing", async () => {
    m.confirmCategory.mockResolvedValue({ ok: false, error: "forbidden" });
    m.confirmLogo.mockResolvedValue({ ok: false, error: "forbidden" });
    await uploadCategoryImage();
    await waitFor(() => expect(m.confirmCategory).toHaveBeenCalled());
    cleanup();
    uploadLogo();
    await waitFor(() => expect(m.toast.error).toHaveBeenCalled());
    expect(requested).toEqual([]);
  });

  it("test_AS_119_warm_up_resolves_on_load_on_error_and_without_an_image", async () => {
    const made: SlowImage[] = [];
    const done = warmGuestImage("category", "https://x/y.webp", () => {
      const img = new SlowImage();
      made.push(img);
      return img as unknown as HTMLImageElement;
    });
    made[0].onload!();
    made[1].onerror!();
    made[2].onload!();
    await expect(done).resolves.toBeUndefined();
    await expect(warmGuestImage("logo", null)).resolves.toBeUndefined();
    expect(requested).toHaveLength(3);
  });
});
