/**
 * F198 (AS-119): osobine menija gosta zbog kojih LCP na sporoj mobilnoj vezi ostaje ispod 3 s.
 * Samo vrijeme mjeri tests/perf; ovi testovi u svakom CI pokretanju čuvaju ono od čega ono zavisi.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryGrid } from "@/components/guest/category-grid";
import { CATEGORY_IMAGE_QUALITY } from "@/lib/guest/image-variants";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { woff2CodePoints } from "../helpers/woff2-cmap";

afterEach(cleanup);

const src = (p: string) => path.resolve(import.meta.dirname, "../../src", p);
const read = (p: string) => readFileSync(src(p), "utf8");

// F216: 12 kategorija; devet okruglih slika stane na prvi ekran, ostale su ispod
const categories: GuestCategory[] = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, name: `K${i}`, position: i, image_url: "/galerija/kafa.webp" }));
const products: GuestProduct[] = categories.map((c, i) => ({ id: `p${i}`, category_id: c.id, name: "P", description: null, price: 1, is_unavailable: false, position: 0 }));

/** Svi izvorni fajlovi koje uvozi neki fajl (bez uvoza samo tipova i bez "use server" akcija). */
function clientImports(entry: string, seen = new Map<string, string[]>()): Map<string, string[]> {
  if (seen.has(entry)) return seen;
  const code = readFileSync(entry, "utf8");
  if (/^\s*["']use server["']/.test(code)) return seen;
  const specs = [...code.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
  seen.set(entry, specs);
  for (const s of specs) {
    if (!s.startsWith("@/") && !s.startsWith(".")) continue;
    const base = s.startsWith("@/") ? src(s.slice(2)) : path.resolve(path.dirname(entry), s);
    const file = [".ts", ".tsx", "/index.ts", "/index.tsx", ""].map((x) => base + x).find((f) => existsSync(f) && statSync(f).isFile());
    if (file && /\.tsx?$/.test(file)) clientImports(file, seen);
  }
  return seen;
}

describe("AS-119 učitavanje menija gosta", () => {
  it("test_AS_119_one_high_priority_image_then_the_first_screen_then_lazy_ones_below", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    const imgs = screen.getAllByTestId("category-image");
    expect(imgs.map((i) => i.getAttribute("loading"))).toEqual([...Array(9).fill("eager"), "lazy", "lazy", "lazy"]);
    expect(imgs.map((i) => i.getAttribute("fetchpriority"))).toEqual(["high", ...Array(8).fill("auto"), "low", "low", "low"]);
  });

  it("test_AS_119_card_images_are_not_requested_wider_than_needed", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getAllByTestId("category-image")[0]).toHaveAttribute("sizes", "(min-width: 640px) 160px, 96px");
    // F209: kvalitet dolazi iz zajedničkog izvora sa zagrijavanjem
    expect(CATEGORY_IMAGE_QUALITY).toBe(60);
    expect(read("components/guest/category-card-image.tsx")).toContain("quality={CATEGORY_IMAGE_QUALITY}");
    expect(readFileSync(src("../next.config.ts"), "utf8")).toContain("qualities: [60, 75]");
  });

  it("test_AS_119_menu_width_does_not_depend_on_image_sizes", () => {
    // bez w-full širina menija prati slike koje stižu, pa kasnija (šira) kartica postane novi LCP element.
    // Stvarni raspored provjerava tests/perf (jsdom ga ne računa).
    const main = read("app/m/[token]/page.tsx").match(/<main[^>]*?className="([^"]*)"[^>]*?data-testid="guest-menu"/);
    expect(main?.[1].split(" ")).toContain("w-full");
  });

  it("test_AS_119_functions_run_next_to_the_database", () => {
    // baza je u eu-west-1; podrazumijevana Vercel regija (iad1) dodaje prekookeanski put svakom upitu menija
    expect(JSON.parse(readFileSync(src("../vercel.json"), "utf8")).regions).toEqual(["dub1"]);
  });

  it("test_AS_119_optimized_images_stay_cached_for_31_days", () => {
    expect(readFileSync(src("../next.config.ts"), "utf8")).toContain("minimumCacheTTL: 2678400");
  });

  it("test_AS_119_server_html_requests_only_the_first_screen_images", () => {
    const html = renderToStaticMarkup(<CategoryGrid categories={categories} products={products} />);
    expect(html.match(/<img /g)).toHaveLength(9);
    expect(html.match(/data-testid="category-image-pending"/g)).toHaveLength(3);
  });

  it("test_AS_119_images_below_the_first_screen_wait_for_the_page_load_event", () => {
    const state = vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    try {
      render(<CategoryGrid categories={categories} products={products} />);
      expect(screen.getAllByTestId("category-image")).toHaveLength(9);
      state.mockReturnValue("complete");
      act(() => void window.dispatchEvent(new Event("load")));
      expect(screen.getAllByTestId("category-image")).toHaveLength(12);
      expect(screen.queryByTestId("category-image-pending")).toBeNull();
    } finally {
      state.mockRestore();
    }
  });

  it("test_AS_119_guest_menu_client_code_does_not_ship_zod", () => {
    const graph = new Map<string, string[]>();
    for (const f of ["components/guest/cart/guest-menu-cart.tsx", "components/guest/service-buttons.tsx", "components/guest/header.tsx"]) clientImports(src(f), graph);
    expect(graph.size).toBeGreaterThan(8); // obilazak je stvarno ušao u zavisnosti
    const offenders = [...graph].filter(([, specs]) => specs.some((s) => s === "zod" || s.startsWith("zod/"))).map(([f]) => f);
    expect(offenders).toEqual([]);
  });

  it("test_AS_119_web_fonts_are_not_preloaded_ahead_of_the_menu_image", () => {
    const layout = read("app/layout.tsx");
    for (const font of ["localFont", "Geist_Mono"]) {
      expect(new RegExp(`= ${font}\\(\\{[\\s\\S]*?\\n\\}\\);`).exec(layout)![0]).toContain("preload: false");
    }
  });

  it("test_AS_119_text_comes_from_one_small_local_font_with_serbian_letters", () => {
    // F210: Outfit (lokalni podskup) zamjenjuje Inter; nema Google fonta za tekst, a fajl mora ostati manji od
    // ranijih Inter fajlova zajedno (48 KB latin + 4,6 KB čćžšđ).
    const layout = read("app/layout.tsx");
    expect(layout).toContain('src: "./fonts/outfit.woff2"');
    expect(layout).not.toMatch(/\bInter\b/);
    expect(statSync(src("app/fonts/outfit.woff2")).size).toBeLessThan(40_000);
    const have = woff2CodePoints(src("app/fonts/outfit.woff2"));
    expect([..."ABCabc019ČčĆćŠšŽžĐđ€–„“…"].filter((ch) => !have.has(ch.codePointAt(0)!))).toEqual([]);
    expect(read("app/globals.css")).toContain("--font-sans: var(--font-outfit), system-ui, sans-serif;");
  });
});
