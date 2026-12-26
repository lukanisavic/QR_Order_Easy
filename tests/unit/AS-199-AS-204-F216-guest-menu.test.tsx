/**
 * F216: prvi ekran menija gosta po odobrenim ekranima — grupe Piće/Hrana, okrugle kategorije, donja traka, boja lokala.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/m/[token]/actions", () => ({ createServiceRequestAction: vi.fn(), submitOrderAction: vi.fn() }));
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: vi.fn(async () => ({ ok: true, orders: [] })) }));

import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { CategoryGrid } from "@/components/guest/category-grid";
import { GuestHeader } from "@/components/guest/header";
import { buildBrandStyle } from "@/lib/guest/branding";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import type { MenuGroup } from "@/lib/menu/groups";
import { BRAND_TEXT_DARK, contrastRatio, readableTextColor } from "@/lib/venue/settings";

const cat = (id: string, name: string, menu_group: MenuGroup, image_url: string | null = null): GuestCategory => ({
  id,
  name,
  position: 1,
  image_url,
  menu_group,
});
const product = (categoryId: string): GuestProduct => ({
  id: `p-${categoryId}`,
  category_id: categoryId,
  name: `Stavka ${categoryId}`,
  description: null,
  price: 2,
  is_unavailable: false,
  position: 1,
});

const KAFA = cat("c1", "Kafa", "pice", "/galerija/kafa.webp");
const RAKIJA = cat("c2", "Žestoka pića", "pice");
const PIZZE = cat("c3", "Pizze", "hrana", "/galerija/pice.webp");
const ALL = [KAFA, RAKIJA, PIZZE];
const PRODUCTS = ALL.map((c) => product(c.id));

const names = () => screen.queryAllByTestId("category-name").map((n) => n.textContent);
const card = (name: string) => screen.getAllByTestId("guest-category").find((e) => e.textContent === name)!;
const menu = (props: Partial<Parameters<typeof GuestMenuCart>[0]> = {}) => (
  <GuestMenuCart
    token={"t".repeat(22)}
    tableId="t1"
    categories={ALL}
    products={PRODUCTS}
    header={<GuestHeader venueName="Caffe Bar Demo" tableName="Sto 1" logoUrl={null} />}
    {...props}
  />
);

let scrollY = 0;
beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  scrollY = 0;
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
  window.scrollTo = vi.fn((o?: ScrollToOptions | number) => {
    scrollY = typeof o === "object" ? (o.top ?? 0) : 0;
  }) as unknown as typeof window.scrollTo;
});
afterEach(cleanup);

describe("AS-199 dugmad Piće i Hrana", () => {
  it("test_AS_199_both_groups_show_two_buttons_that_switch_categories_in_place", () => {
    render(<CategoryGrid categories={ALL} products={PRODUCTS} />);
    const group = screen.getByTestId("group-switch");
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(["Piće", "Hrana"]);
    expect(names()).toEqual(["Kafa", "Žestoka pića"]);
    const url = window.location.href;
    fireEvent.click(screen.getByTestId("group-hrana"));
    expect(names()).toEqual(["Pizze"]);
    expect(screen.getByTestId("group-hrana")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("group-pice")).toHaveAttribute("aria-pressed", "false");
    expect(window.location.href).toBe(url);
  });

  it("test_AS_199_one_group_shows_no_buttons", () => {
    render(<CategoryGrid categories={[KAFA, RAKIJA]} products={PRODUCTS} />);
    expect(screen.queryByTestId("group-switch")).toBeNull();
    expect(screen.queryByRole("button", { name: "Hrana" })).toBeNull();
  });

  it("test_AS_199_AS_101_a_group_whose_categories_have_no_products_does_not_count", () => {
    render(<CategoryGrid categories={ALL} products={[product("c1")]} />);
    expect(screen.queryByTestId("group-switch")).toBeNull();
    expect(names()).toEqual(["Kafa"]);
  });
});

describe("AS-200 grupa na kojoj se meni otvara", () => {
  it("test_AS_200_opens_on_drinks_by_default_and_on_food_when_the_owner_chose_it", () => {
    render(<CategoryGrid categories={ALL} products={PRODUCTS} />);
    expect(names()).toEqual(["Kafa", "Žestoka pića"]);
    cleanup();
    render(<CategoryGrid categories={ALL} products={PRODUCTS} firstGroup="hrana" />);
    expect(names()).toEqual(["Pizze"]);
  });

  it("test_AS_200_when_the_first_group_is_empty_the_other_one_opens", () => {
    render(<CategoryGrid categories={ALL} products={[product("c3")]} firstGroup="pice" />);
    expect(names()).toEqual(["Pizze"]);
    cleanup();
    render(<CategoryGrid categories={ALL} products={[product("c1")]} firstGroup="hrana" />);
    expect(names()).toEqual(["Kafa"]);
  });
});

describe("AS-201 okrugle kategorije", () => {
  it("test_AS_201_AS_099_three_per_row_round_picture_with_plaque_in_venue_colour", () => {
    render(<CategoryGrid categories={[KAFA, RAKIJA]} products={PRODUCTS} />);
    expect(screen.getByTestId("category-grid")).toHaveClass("grid-cols-3");
    const image = within(card("Kafa")).getByTestId("category-image");
    expect(image).toHaveClass("rounded-full", "object-cover");
    expect(within(card("Kafa")).getByTestId("category-name")).toHaveClass("guest-plaque", "uppercase");
  });

  it("test_AS_201_category_without_a_picture_or_with_a_broken_one_shows_an_icon", () => {
    render(<CategoryGrid categories={[KAFA, RAKIJA]} products={PRODUCTS} />);
    expect(within(card("Žestoka pića")).getByTestId("category-icon")).toBeInTheDocument();
    expect(within(card("Kafa")).queryByTestId("category-icon")).toBeNull();
    fireEvent.error(within(card("Kafa")).getByTestId("category-image"));
    expect(within(card("Kafa")).getByTestId("category-icon")).toBeInTheDocument();
  });
});

describe("AS-202 povratak iz kategorije", () => {
  async function openFromFood(goBack: () => void) {
    render(<CategoryGrid categories={ALL} products={PRODUCTS} />);
    fireEvent.click(screen.getByTestId("group-hrana"));
    scrollY = 640;
    fireEvent.click(card("Pizze"));
    expect(scrollY).toBe(0); // spisak počinje od vrha
    act(goBack);
    await waitFor(() => expect(screen.getByTestId("category-grid")).toBeInTheDocument());
    expect(names()).toEqual(["Pizze"]);
    await waitFor(() => expect(scrollY).toBe(640));
  }

  it("test_AS_202_back_button_returns_to_the_same_group_and_scroll_position", async () => {
    await openFromFood(() => void fireEvent.click(screen.getByTestId("category-back")));
  });

  it("test_AS_202_browser_back_returns_to_the_same_group_and_scroll_position", async () => {
    await openFromFood(() => window.history.back());
  });

  it("test_AS_202_group_survives_a_reload_inside_the_category", async () => {
    render(<CategoryGrid categories={ALL} products={PRODUCTS} />);
    fireEvent.click(screen.getByTestId("group-hrana"));
    fireEvent.click(card("Pizze"));
    cleanup(); // „osvježavanje“: istorija preglednika ostaje
    render(<CategoryGrid categories={ALL} products={PRODUCTS} />);
    expect(screen.getByTestId("category-products")).toHaveAttribute("data-category-id", "c3");
    fireEvent.click(screen.getByTestId("category-back"));
    await waitFor(() => expect(names()).toEqual(["Pizze"]));
  });
});

describe("AS-203 traka na dnu", () => {
  const items = () => within(screen.getByTestId("guest-nav")).getAllByRole("button");

  it("test_AS_203_five_items_in_order_and_cart_shows_the_number_of_items", () => {
    render(menu());
    expect(items().map((b) => b.textContent)).toEqual(["Meni", "Moje", "Konobar", "Plati", "Korpa0"]);
    expect(screen.getByTestId("tab-menu")).toHaveAttribute("aria-current", "page");
    fireEvent.click(card("Kafa"));
    fireEvent.click(screen.getByTestId("product-add"));
    fireEvent.click(screen.getByTestId("product-add"));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("2");
    expect(screen.getByTestId("cart-count")).not.toHaveClass("sr-only");
  });

  it("test_AS_203_every_item_opens_its_screen_and_nothing_is_lost_in_between", async () => {
    render(menu());
    fireEvent.click(screen.getByTestId("group-hrana"));
    fireEvent.click(card("Pizze"));
    fireEvent.click(screen.getByTestId("product-add"));
    for (const [tab, panel] of [
      ["my-orders-button", "my-orders-panel"],
      ["tab-waiter", "waiter-panel"],
      ["want-to-pay", "pay-panel"],
      ["cart-button", "cart-panel"],
    ]) {
      fireEvent.click(screen.getByTestId(tab));
      expect(screen.getByTestId(panel)).toHaveAttribute("role", "dialog");
      expect(screen.getByTestId(tab)).toHaveAttribute("aria-current", "page");
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
    }
    expect(screen.getByTestId("cart-item")).toHaveTextContent("Stavka c3");
    fireEvent.click(screen.getByTestId("cart-close"));
    // meni je ostao tamo gdje je bio
    expect(screen.getByTestId("category-products")).toHaveAttribute("data-category-id", "c3");
    // „Meni“ vodi na kategorije, na istu grupu
    fireEvent.click(screen.getByTestId("tab-menu"));
    await waitFor(() => expect(screen.getByTestId("category-grid")).toBeInTheDocument());
    expect(names()).toEqual(["Pizze"]);
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
  });

  it("test_AS_116_AS_117_navigation_is_serbian_and_has_no_language_switch", () => {
    render(menu());
    expect(screen.getByRole("navigation")).toHaveAccessibleName("Glavna navigacija menija");
    expect(screen.getByTestId("table-name")).toHaveTextContent("Sto 1");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Meni");
    expect(screen.queryByRole("button", { name: /^(EN|SR|English|Srpski)$/ })).toBeNull();
  });
});

describe("AS-204 i AS-098 boja i logo lokala", () => {
  const steps = Array.from({ length: 18 }, (_, i) => (i * 15).toString(16).padStart(2, "0"));

  it("test_AS_204_text_on_the_venue_colour_has_at_least_4_5_contrast_for_every_colour", () => {
    let worst = 21;
    let checked = 0;
    for (const r of steps)
      for (const g of steps)
        for (const b of steps) {
          const bg = `#${r}${g}${b}`;
          const style = buildBrandStyle(bg) as Record<string, string>;
          expect(style["--brand-color"]).toBe(bg); // boja lokala se ne mijenja
          worst = Math.min(worst, contrastRatio(bg, style["--brand-contrast"]));
          checked++;
        }
    expect(checked).toBe(18 ** 3);
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it("test_AS_204_uses_white_or_dark_brown_and_black_only_for_the_middle_tones", () => {
    expect(readableTextColor("#f2a534")).toBe(BRAND_TEXT_DARK);
    expect(readableTextColor("#1f6f54")).toBe("#ffffff");
    expect(readableTextColor("#1d4e89")).toBe("#ffffff");
    expect(readableTextColor("#d9480f")).toBe("#000000");
  });

  it("test_AS_204_default_is_orange_with_readable_dark_text", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../../src/app/globals.css"), "utf8");
    const theme = css.slice(css.indexOf(".theme-guest {"), css.indexOf("body:has(.theme-guest)"));
    const color = theme.match(/--brand-color: (#[0-9a-f]{6});/)![1];
    const text = theme.match(/--brand-contrast: (#[0-9a-f]{6});/)![1];
    expect(color).toBe("#f2a534");
    expect(contrastRatio(color, text)).toBeGreaterThanOrEqual(4.5);
  });

  it("test_AS_098_venue_logo_is_shown_and_a_mark_stands_in_without_one", () => {
    render(<GuestHeader venueName="Lokal" tableName="Sto 2" logoUrl="/galerija/kafa.webp" />);
    expect(screen.getByTestId("venue-logo")).toHaveAttribute("alt", "Lokal");
    cleanup();
    render(<GuestHeader venueName="Lokal" tableName="Bašta 2" logoUrl={null} />);
    expect(screen.getByTestId("venue-logo-fallback")).toBeInTheDocument();
    expect(screen.getByTestId("table-name")).toHaveTextContent("Sto: Bašta 2");
  });
});

describe("F216 AS-119: prvo iscrtavanje", () => {
  it("test_AS_119_css_is_inlined_so_first_paint_does_not_wait_for_a_stylesheet_request", () => {
    expect(readFileSync("next.config.ts", "utf8")).toMatch(/experimental:\s*\{[^}]*inlineCss:\s*true/);
  });
});
