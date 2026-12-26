/**
 * F203 (AS-119, M9 scrutiny FU-B): brz prvi ekran i kad meni nije "idealan" (prva kategorija bez slike, pokvarena slika,
 * foto logo). Vrijeme mjeri tests/perf; ovdje se čuva od čega zavisi.
 */
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryGrid } from "@/components/guest/category-grid";
import { LogoImage } from "@/components/guest/logo-image";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const menu = (images: (string | null)[]) => {
  const categories: GuestCategory[] = images.map((image_url, i) => ({ id: `c${i}`, name: `K${i}`, position: i, image_url }));
  const products: GuestProduct[] = categories.map((c, i) => ({ id: `p${i}`, category_id: c.id, name: "P", description: null, price: 1, is_unavailable: false, position: 0 }));
  return { categories, products };
};
const IMG = (n: number) => `/galerija/${["kafa", "pivo", "pice", "caj"][n]}.webp`;
const card = (i: number) => screen.getAllByTestId("guest-category")[i];
const imageIn = (i: number) => within(card(i)).queryByTestId("category-image");
const expectPriority = (i: number) => {
  expect(imageIn(i)).toHaveAttribute("loading", "eager");
  expect(imageIn(i)).toHaveAttribute("fetchpriority", "high");
};

describe("AS-119 prvi ekran za svaki uobičajen meni", () => {
  /** F216: devet okruglih slika stane na prvi ekran; čekaju samo one ispod. */
  const BELOW = 9;
  const many = (first: (string | null)[]) => menu([...first, ...Array(BELOW + 2 - first.length).fill(IMG(3))]);

  it("test_AS_119_first_category_without_image_gives_priority_to_the_next_one_in_server_html", () => {
    const html = renderToStaticMarkup(<CategoryGrid {...menu([null, null, IMG(0), IMG(1)])} />);
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toContain("kafa.webp");
    expect(imgs[0]).toMatch(/fetchpriority="high"/i);
    expect(imgs[0]).toContain('loading="eager"');
    expect(imgs[1]).not.toMatch(/fetchpriority="high"/i);
  });

  it("test_AS_119_broken_first_image_hands_priority_to_the_next_without_waiting_for_page_load", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    render(<CategoryGrid {...many([IMG(0), IMG(1), IMG(2)])} />);
    fireEvent.error(imageIn(0)!);
    expect(imageIn(0)).toBeNull();
    expectPriority(1);
    expect(imageIn(BELOW)).toBeNull();
  });

  it("test_AS_119_image_that_failed_before_hydration_is_skipped_without_an_error_event", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockImplementation(function (this: HTMLImageElement) {
      return (this.getAttribute("src") ?? "").includes("kafa");
    });
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    render(<CategoryGrid {...menu([IMG(0), IMG(1)])} />);
    expect(imageIn(0)).toBeNull();
    expectPriority(1);
  });

  it("test_AS_119_after_a_broken_image_the_ones_below_wait_for_the_replacement_to_load", async () => {
    // greška stigne tek kad je stranica već "učitana": slike ispod ekrana ne smiju dijeliti vezu s novom prvom slikom
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    const view = render(<CategoryGrid {...many([IMG(0), IMG(1)])} />);
    fireEvent.error(imageIn(0)!);
    vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
    act(() => void window.dispatchEvent(new Event("load")));
    expectPriority(1);
    expect(view.queryAllByTestId("category-image")).toHaveLength(BELOW - 1);
    fireEvent.load(imageIn(1)!);
    // next/image javlja onLoad tek poslije decode(), dakle asinhrono
    await waitFor(() => expect(view.queryAllByTestId("category-image")).toHaveLength(BELOW + 1));
  });

  it("test_AS_119_a_late_broken_image_never_hides_images_already_shown", async () => {
    render(<CategoryGrid {...many([IMG(0), IMG(1), IMG(2)])} />); // stranica učitana: sve su prikazane
    fireEvent.load(imageIn(1)!);
    fireEvent.load(imageIn(BELOW)!);
    await act(async () => {});
    fireEvent.error(imageIn(0)!);
    expect(imageIn(1)).not.toBeNull();
    expect(imageIn(BELOW)).not.toBeNull();
    expectPriority(1);
  });

  it("test_AS_119_logo_is_served_resized_with_low_priority", () => {
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://x.supabase.co"}/storage/v1/object/public/venue-images/v/logo/a.webp`;
    render(<LogoImage src={url} alt="Kafić" />);
    const logo = screen.getByTestId("venue-logo");
    const asked = new URL(logo.getAttribute("src")!, "http://localhost");
    expect(asked.pathname).toBe("/_next/image");
    expect(asked.searchParams.get("url")).toBe(url);
    expect(Number(asked.searchParams.get("w"))).toBeLessThanOrEqual(384);
    expect(logo).toHaveAttribute("fetchpriority", "low");
  });

  it("test_AS_119_nightly_lcp_check_runs_when_anything_behind_the_menu_changes", () => {
    const yml = readFileSync(".github/workflows/perf.yml", "utf8");
    for (const p of ["src/lib/menu/**", "src/lib/guest/**", "src/app/globals.css", "package.json", "package-lock.json", "supabase/migrations/**"]) {
      expect(yml).toContain(`- "${p}"`);
    }
  });
});
