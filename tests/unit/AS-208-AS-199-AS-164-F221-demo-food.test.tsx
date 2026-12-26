// F221: demo lokal ima hranu (AS-208, AS-164, AS-199) i prazan ekran „Moje“ nudi „Pogledaj meni“ (dodatak F217).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const getOrders = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: (i: unknown) => getOrders(i) }));
vi.mock("@/app/m/[token]/actions", () => ({ submitOrderAction: vi.fn() }));

import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { MyOrders } from "@/components/guest/my-orders";
import { DEMO_CATEGORIES } from "@/lib/demo/demo-venue";
import { findGalleryImage, galleryUrl } from "@/lib/menu/gallery";
import { CATEGORY_SUGGESTIONS } from "@/lib/menu/suggestions";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  getOrders.mockReset();
});

const food = DEMO_CATEGORIES.filter((c) => c.group === "hrana");

describe("F221 demo lokal: hrana", () => {
  it("test_AS_208_demo_venue_has_several_food_categories_each_with_priced_and_described_products", () => {
    expect(food.map((c) => c.name)).toEqual(["Sendviči", "Deserti", "Predjela", "Salate", "Pizze", "Tjestenina", "Roštilj", "Glavna jela"]);
    for (const c of food) {
      expect(c.products.length).toBeGreaterThanOrEqual(3);
      for (const pr of c.products) {
        expect(pr.price).toBeGreaterThan(0);
        expect(pr.description.length).toBeGreaterThan(0);
        expect(pr.description.length).toBeLessThanOrEqual(80);
      }
    }
  });

  it("test_AS_164_new_food_category_names_use_their_built_in_picture_where_one_exists", () => {
    for (const c of food.filter((x) => x.name !== "Deserti")) {
      const suggestion = CATEGORY_SUGGESTIONS.find((s) => s.name === c.name);
      expect(suggestion, c.name).toBeDefined();
      const picture = findGalleryImage(suggestion!.galleryKey);
      expect(c.image, c.name).toBe(picture ? galleryUrl(picture) : null);
    }
  });

  it("test_AS_199_demo_content_gives_drinks_and_food_buttons_and_food_lists_every_food_category", () => {
    const categories = DEMO_CATEGORIES.map((c, i) => ({ id: `c${i}`, name: c.name, position: i, image_url: c.image, menu_group: c.group }));
    const products = DEMO_CATEGORIES.flatMap((c, i) =>
      c.products.map((pr, j) => ({ id: `p${i}-${j}`, category_id: `c${i}`, name: pr.name, description: pr.description, price: pr.price, is_unavailable: false, position: j })),
    );
    render(<GuestMenuCart token={"t".repeat(22)} tableId="t1" categories={categories} products={products} />);
    expect(screen.getByRole("button", { name: "Piće" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hrana" }));
    for (const c of food) expect(screen.getByRole("button", { name: c.name })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Kafa" })).toBeNull();
  });
});

describe("F221 prazan ekran „Moje“", () => {
  const order = { id: "o1", dailyNumber: 1, status: "pending", note: null, rejectReason: null, createdAt: "", tableName: "Sto 1", items: [{ name: "Espresso", price: 1.2, quantity: 1, note: null }], total: 1.2 };

  it("test_AS_113_empty_my_orders_offers_view_menu_and_still_goes_to_the_menu", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [] });
    const onOrderMore = vi.fn();
    render(<MyOrders token={"t".repeat(22)} onClose={() => {}} onOrderMore={onOrderMore} />);
    await waitFor(() => expect(screen.getByTestId("my-orders-empty")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Poruči još" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pogledaj meni" }));
    expect(onOrderMore).toHaveBeenCalledTimes(1);
  });

  it("test_AS_113_my_orders_with_orders_keeps_order_more", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [order] });
    render(<MyOrders token={"t".repeat(22)} onClose={() => {}} onOrderMore={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("my-order")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Poruči još" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pogledaj meni" })).toBeNull();
  });
});
