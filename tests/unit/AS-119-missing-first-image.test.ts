// @vitest-environment node
// F203 (AS-119): slika prve kartice čijeg fajla nema ne šalje se gostu, pa prioritet već u HTML-u dobija sljedeća.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

const BASE = "https://x.supabase.co";
const full = (p: string) => `${BASE}/storage/v1/object/public/venue-images/${p}`;
const status = new Map<string, number | "network">();
/** Koliko Storage čeka prije odgovora; zahtjev prekida samo rok iz koda. */
let delayMs = 0;
const head = vi.fn(async (url: string, init: RequestInit) => {
  expect(init.method).toBe("HEAD");
  if (delayMs)
    await new Promise<void>((resolve, reject) => {
      init.signal!.throwIfAborted();
      init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
      setTimeout(resolve, delayMs);
    });
  const s = status.get(url) ?? 200;
  if (s === "network") throw new TypeError("fetch failed");
  return new Response(null, { status: s });
});

async function guestImages(images: (string | null)[], withoutProducts: number[] = [], groups: { of?: string[]; first?: string } = {}) {
  rpc.mockResolvedValue({
    error: null,
    data: {
      table_id: "tb", table_name: "Sto", table_is_active: true, venue_id: "v", venue_name: "L", venue_status: "trial",
      venue_logo_url: null, venue_brand_color: null, venue_first_menu_group: groups.first,
      categories: images.map((image_url, i) => ({ id: `c${i}`, name: `K${i}`, position: i, image_url, menu_group: groups.of?.[i] })),
      products: images.flatMap((_, i) => (withoutProducts.includes(i) ? [] : [{ id: `p${i}`, category_id: `c${i}`, name: "P", description: null, price: 1, is_unavailable: false, position: 0 }])),
    },
  });
  const { fetchGuestMenu } = await import("@/lib/guest/fetch");
  const state = await fetchGuestMenu("token");
  if (state.kind !== "menu") throw new Error(state.kind);
  return state.data.categories.map((c) => c.image_url);
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", head);
  status.clear();
  delayMs = 0;
  head.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("AS-119 slika prve kartice koje nema u Storage-u", () => {
  it.each([400, 404])("test_AS_119_missing_first_image_is_left_out_so_the_next_one_leads_%i", async (code) => {
    status.set(full("a.webp"), code);
    expect(await guestImages(["a.webp", "b.webp", "c.webp"])).toEqual([null, full("b.webp"), full("c.webp")]);
    expect(head).toHaveBeenCalledTimes(2); // treća se ne provjerava
  });

  it("test_AS_119_menu_with_working_first_image_costs_one_check", async () => {
    expect(await guestImages([null, "a.webp", "b.webp"])).toEqual([null, full("a.webp"), full("b.webp")]);
    expect(head.mock.calls.map((c) => c[0])).toEqual([full("a.webp")]);
  });

  it("test_AS_119_gallery_menu_and_menu_without_images_are_not_checked", async () => {
    expect(await guestImages(["/galerija/kafa.webp", "a.webp"])).toEqual(["/galerija/kafa.webp", full("a.webp")]);
    expect(await guestImages([null, null])).toEqual([null, null]);
    expect(head).not.toHaveBeenCalled();
  });

  it.each([500, "network"] as const)("test_AS_119_image_is_kept_when_storage_cannot_answer_%s", async (s) => {
    status.set(full("a.webp"), s);
    expect(await guestImages(["a.webp", "b.webp"])).toEqual([full("a.webp"), full("b.webp")]);
  });

  it("test_AS_119_hidden_category_is_skipped_and_checks_stop_after_three", async () => {
    for (const f of ["a", "b", "c", "d", "e"]) status.set(full(`${f}.webp`), 404);
    expect(await guestImages(["a.webp", "b.webp", "c.webp", "d.webp", "e.webp"], [0])).toEqual([full("a.webp"), null, null, null, full("e.webp")]);
  });

  // F230: gost ne vidi meni dok server čeka provjeru, pa sve provjere zajedno smiju trajati oko 150 ms
  it("test_AS_119_menu_is_sent_within_about_150ms_when_storage_does_not_answer", async () => {
    delayMs = 60_000;
    const started = performance.now();
    expect(await guestImages(["a.webp", "b.webp", "c.webp"])).toEqual([full("a.webp"), full("b.webp"), full("c.webp")]);
    expect(performance.now() - started).toBeLessThan(400);
  });

  it("test_AS_119_limit_is_shared_by_all_checks_not_one_per_image", async () => {
    for (const f of ["a", "b", "c"]) status.set(full(`${f}.webp`), 404);
    delayMs = 100;
    const started = performance.now();
    // prva stigne u roku, druga više ne: ostaje slika (klijent je hvata), a meni ne čeka treću
    expect(await guestImages(["a.webp", "b.webp", "c.webp"])).toEqual([null, full("b.webp"), full("c.webp")]);
    expect(performance.now() - started).toBeLessThan(400);
  });

  // F228: meni koji se otvara na Hrani ima na prvom ekranu slike Hrane, iako su Piće po redu prije
  it("test_AS_119_missing_first_image_of_the_opening_hrana_group_is_left_out", async () => {
    status.set(full("h1.webp"), 404);
    const result = await guestImages(["p.webp", "h1.webp", "h2.webp"], [], { of: ["pice", "hrana", "hrana"], first: "hrana" });
    expect(result).toEqual([full("p.webp"), null, full("h2.webp")]);
    expect(head.mock.calls.map((c) => c[0])).toEqual([full("h1.webp"), full("h2.webp")]);
  });

  it("test_AS_119_check_uses_the_non_empty_group_when_the_chosen_one_has_nothing_to_show", async () => {
    status.set(full("p.webp"), 404);
    // jedina kategorija Hrane nema proizvoda, pa se meni otvara na Piću
    const result = await guestImages(["h.webp", "p.webp", "p2.webp"], [0], { of: ["hrana", "pice", "pice"], first: "hrana" });
    expect(result).toEqual([full("h.webp"), null, full("p2.webp")]);
  });
});
