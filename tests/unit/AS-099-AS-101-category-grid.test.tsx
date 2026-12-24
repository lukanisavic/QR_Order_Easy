/**
 * Unit tests for guest CategoryGrid component and category helper functions.
 *
 * AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
 * AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
 * AS-066 (gostova polovina): Redosljed kategorija gosta odgovara
 *         redosljed koji je vlasnik postavio (position).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { CategoryGrid } from "@/components/guest/category-grid";
import { getVisibleCategories, getCategoryProducts } from "@/lib/guest/categories";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
});

// ── Helpers ───────────────────────────────────────────────────────────────

function makeCategory(overrides: Partial<GuestCategory> = {}): GuestCategory {
  return {
    id: "cat-1",
    name: "Pića",
    position: 1,
    image_url: null,
    ...overrides,
  };
}

function makeProduct(overrides: Partial<GuestProduct> = {}): GuestProduct {
  return {
    id: "prod-1",
    category_id: "cat-1",
    name: "Kafa",
    description: null,
    price: 1.5,
    is_unavailable: false,
    position: 1,
    ...overrides,
  };
}

// ── Pure function: getVisibleCategories ───────────────────────────────────

describe("test_AS_101_getVisibleCategories_pure_function", () => {
  it("returns categories that have at least one product", () => {
    const categories = [makeCategory({ id: "c1", name: "Pića" }), makeCategory({ id: "c2", name: "Hrana" })];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    const visible = getVisibleCategories(categories, products);
    expect(visible).toHaveLength(1);
    expect(visible[0].id).toBe("c1");
  });

  it("excludes a category that has no products", () => {
    const categories = [makeCategory({ id: "c1" }), makeCategory({ id: "c2", name: "Prazna" })];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    const visible = getVisibleCategories(categories, products);
    const ids = visible.map((c) => c.id);
    expect(ids).not.toContain("c2");
  });

  it("returns empty array when no categories have products", () => {
    const categories = [makeCategory({ id: "c1" })];
    const visible = getVisibleCategories(categories, []);
    expect(visible).toHaveLength(0);
  });

  it("returns empty array when both inputs are empty", () => {
    expect(getVisibleCategories([], [])).toHaveLength(0);
  });
});

describe("test_AS_066_getVisibleCategories_preserves_position_order", () => {
  it("preserves the input order (categories come pre-sorted by position from RPC)", () => {
    const categories: GuestCategory[] = [
      { id: "c1", name: "Prva", position: 1, image_url: null },
      { id: "c2", name: "Druga", position: 2, image_url: null },
      { id: "c3", name: "Treća", position: 3, image_url: null },
    ];
    const products: GuestProduct[] = [
      makeProduct({ id: "p1", category_id: "c1" }),
      makeProduct({ id: "p2", category_id: "c2" }),
      makeProduct({ id: "p3", category_id: "c3" }),
    ];
    const visible = getVisibleCategories(categories, products);
    expect(visible.map((c) => c.id)).toEqual(["c1", "c2", "c3"]);
  });

  it("preserves non-consecutive position order after owner reorder", () => {
    // Simulate owner having moved position 3 → 1; RPC returns them in DB order
    const categories: GuestCategory[] = [
      { id: "c3", name: "Treća", position: 1, image_url: null },
      { id: "c1", name: "Prva", position: 2, image_url: null },
      { id: "c2", name: "Druga", position: 3, image_url: null },
    ];
    const products: GuestProduct[] = [
      makeProduct({ id: "p1", category_id: "c1" }),
      makeProduct({ id: "p2", category_id: "c2" }),
      makeProduct({ id: "p3", category_id: "c3" }),
    ];
    const visible = getVisibleCategories(categories, products);
    expect(visible.map((c) => c.id)).toEqual(["c3", "c1", "c2"]);
    expect(visible.map((c) => c.name)).toEqual(["Treća", "Prva", "Druga"]);
  });
});

// ── Pure function: getCategoryProducts ───────────────────────────────────

describe("getCategoryProducts", () => {
  it("returns only products belonging to the given category", () => {
    const products = [
      makeProduct({ id: "p1", category_id: "c1" }),
      makeProduct({ id: "p2", category_id: "c2" }),
      makeProduct({ id: "p3", category_id: "c1" }),
    ];
    const result = getCategoryProducts("c1", products);
    expect(result.map((p) => p.id)).toEqual(["p1", "p3"]);
  });

  it("returns empty array when no products match", () => {
    const products = [makeProduct({ id: "p1", category_id: "c2" })];
    expect(getCategoryProducts("c1", products)).toHaveLength(0);
  });
});

// ── CategoryGrid component: AS-099 ────────────────────────────────────────

// F089: slika ide kroz next/image, pa je src optimizator (/_next/image?url=<izvor>); izvor mora ostati nepromijenjen
const imageSource = (img: HTMLElement): string => {
  const src = img.getAttribute("src") ?? "";
  // F155: sa onError rukovaocem next/image ponovo postavlja src, pa jsdom vraća apsolutnu adresu (http://localhost:3000/_next/image?...)
  const u = new URL(src, "http://localhost");
  return u.pathname === "/_next/image" ? u.searchParams.get("url")! : src;
};

describe("test_AS_099_CategoryGrid_shows_categories_as_cards_with_image", () => {
  it("renders a card section for each visible category", () => {
    const categories = [
      makeCategory({ id: "c1", name: "Pića", image_url: "https://example.com/pica.jpg" }),
      makeCategory({ id: "c2", name: "Hrana", image_url: "/galerija/hrana.jpg" }),
    ];
    const products = [
      makeProduct({ id: "p1", category_id: "c1" }),
      makeProduct({ id: "p2", category_id: "c2" }),
    ];
    render(<CategoryGrid categories={categories} products={products} />);
    const cards = screen.getAllByTestId("guest-category");
    expect(cards).toHaveLength(2);
  });

  it("renders category image when image_url is a Supabase Storage https URL", () => {
    const categories = [makeCategory({ id: "c1", image_url: "https://xyz.supabase.co/storage/v1/object/public/cat.jpg" })];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={products} />);
    const img = screen.getByTestId("category-image");
    expect(imageSource(img)).toBe("https://xyz.supabase.co/storage/v1/object/public/cat.jpg");
  });

  it("renders category image when image_url is a relative /galerija/ path", () => {
    const categories = [makeCategory({ id: "c1", image_url: "/galerija/kafa.jpg" })];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={products} />);
    const img = screen.getByTestId("category-image");
    expect(imageSource(img)).toBe("/galerija/kafa.jpg");
  });

  it("renders no image and no grey bar when image_url is null (F155)", () => {
    const categories = [makeCategory({ id: "c1", image_url: null })];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.queryByTestId("category-image")).not.toBeInTheDocument();
    expect(screen.queryByTestId("category-image-placeholder")).not.toBeInTheDocument();
  });

  it("renders category name inside the card", () => {
    const categories = [makeCategory({ id: "c1", name: "Bezalkoholna Pića" })];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getByTestId("category-name")).toHaveTextContent("Bezalkoholna Pića");
  });

  it("renders products inside each category card", () => {
    const categories = [makeCategory({ id: "c1", name: "Pića" })];
    const products = [
      makeProduct({ id: "p1", category_id: "c1", name: "Voda", price: 1.0 }),
      makeProduct({ id: "p2", category_id: "c1", name: "Sok", price: 2.5 }),
    ];
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getByTestId("guest-category"));
    const card = screen.getByTestId("category-products");
    const names = within(card).getAllByTestId("product-name");
    expect(names.map((n) => n.textContent)).toContain("Voda");
    expect(names.map((n) => n.textContent)).toContain("Sok");
  });

  it("renders formatted price for each product", () => {
    const categories = [makeCategory({ id: "c1" })];
    const products = [makeProduct({ id: "p1", category_id: "c1", price: 3.5 })];
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getByTestId("guest-category"));
    expect(screen.getByTestId("product-price")).toHaveTextContent("3,50 €");
  });

  it("renders unavailable badge for unavailable products", () => {
    const categories = [makeCategory({ id: "c1" })];
    const products = [makeProduct({ id: "p1", category_id: "c1", is_unavailable: true })];
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getByTestId("guest-category"));
    expect(screen.getByTestId("product-unavailable")).toBeInTheDocument();
  });

  it("does NOT render unavailable badge for available products", () => {
    const categories = [makeCategory({ id: "c1" })];
    const products = [makeProduct({ id: "p1", category_id: "c1", is_unavailable: false })];
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getByTestId("guest-category"));
    expect(screen.queryByTestId("product-unavailable")).not.toBeInTheDocument();
  });

  it("renders product description when present", () => {
    const categories = [makeCategory({ id: "c1" })];
    const products = [makeProduct({ id: "p1", category_id: "c1", description: "Svježe cijeđen" })];
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getByTestId("guest-category"));
    expect(screen.getByTestId("product-description")).toHaveTextContent("Svježe cijeđen");
  });

  it("does NOT render description element when description is null", () => {
    const categories = [makeCategory({ id: "c1" })];
    const products = [makeProduct({ id: "p1", category_id: "c1", description: null })];
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getByTestId("guest-category"));
    expect(screen.queryByTestId("product-description")).not.toBeInTheDocument();
  });
});

// ── CategoryGrid component: AS-101 ────────────────────────────────────────

describe("test_AS_101_CategoryGrid_hides_empty_categories", () => {
  it("does NOT render a card for a category with no products", () => {
    const categories = [
      makeCategory({ id: "c1", name: "Ima Proizvoda" }),
      makeCategory({ id: "c2", name: "Nema Proizvoda" }),
    ];
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={products} />);
    const cards = screen.getAllByTestId("guest-category");
    expect(cards).toHaveLength(1);
    const names = screen.getAllByTestId("category-name").map((n) => n.textContent);
    expect(names).toContain("Ima Proizvoda");
    expect(names).not.toContain("Nema Proizvoda");
  });

  it("renders empty menu message when ALL categories have no products", () => {
    const categories = [makeCategory({ id: "c1" }), makeCategory({ id: "c2", name: "Hrana" })];
    render(<CategoryGrid categories={categories} products={[]} />);
    expect(screen.getByTestId("guest-empty-menu")).toBeInTheDocument();
    expect(screen.queryByTestId("guest-category")).not.toBeInTheDocument();
  });

  it("renders empty menu message when categories array is empty", () => {
    render(<CategoryGrid categories={[]} products={[]} />);
    expect(screen.getByTestId("guest-empty-menu")).toBeInTheDocument();
  });

  it("renders empty menu message in Serbian", () => {
    render(<CategoryGrid categories={[]} products={[]} />);
    const msg = screen.getByTestId("guest-empty-menu");
    expect(msg.textContent).not.toBe("");
    // Must be Serbian — not English "empty"
    expect(msg.textContent!.toLowerCase()).not.toContain("empty");
  });

  it("category rendered only for categories with visible products (not hidden)", () => {
    // Note: hidden products are excluded by the RPC — this tests the pure filter
    const categories = [
      makeCategory({ id: "c1", name: "Vidljiva" }),
      makeCategory({ id: "c2", name: "Skrivena" }),
    ];
    // Only c1 has products (is_hidden=false are what the RPC returns)
    const products = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getAllByTestId("guest-category")).toHaveLength(1);
    expect(screen.getByTestId("category-name")).toHaveTextContent("Vidljiva");
  });
});

// ── CategoryGrid: AS-066 guest order ─────────────────────────────────────

describe("test_AS_066_guest_sees_categories_in_owner_position_order", () => {
  it("displays categories in the order received (position order from RPC)", () => {
    // Simulate RPC returning categories sorted by position (after owner reorder)
    const categories: GuestCategory[] = [
      { id: "c3", name: "Treća→Prva", position: 1, image_url: null },
      { id: "c1", name: "Prva→Druga", position: 2, image_url: null },
      { id: "c2", name: "Druga→Treća", position: 3, image_url: null },
    ];
    const products: GuestProduct[] = [
      makeProduct({ id: "p3", category_id: "c3" }),
      makeProduct({ id: "p1", category_id: "c1" }),
      makeProduct({ id: "p2", category_id: "c2" }),
    ];
    render(<CategoryGrid categories={categories} products={products} />);
    const names = screen.getAllByTestId("category-name").map((n) => n.textContent);
    expect(names).toEqual(["Treća→Prva", "Prva→Druga", "Druga→Treća"]);
  });

  it("renders categories for a single venue only (isolation: products from another venue not mixed in)", () => {
    // A different venue's categories should not appear
    const categories: GuestCategory[] = [{ id: "c1", name: "Moj Lokal Cat", position: 1, image_url: null }];
    const otherVenueProducts: GuestProduct[] = [makeProduct({ id: "px", category_id: "other-cat" })];
    // other venue products are not mixed because RPC returns only this venue's data
    const myProducts: GuestProduct[] = [makeProduct({ id: "p1", category_id: "c1" })];
    render(<CategoryGrid categories={categories} products={[...myProducts, ...otherVenueProducts]} />);
    const cards = screen.getAllByTestId("guest-category");
    // Only 1 card — the other venue's category is not in `categories`
    expect(cards).toHaveLength(1);
    expect(screen.getByTestId("category-name")).toHaveTextContent("Moj Lokal Cat");
  });
});

// ── Side-effect guard ─────────────────────────────────────────────────────

describe("test_AS_099_AS_101_no_other_tables_or_pages_affected", () => {
  it("CategoryGrid renders self-contained — no global state leakage between renders", () => {
    const { unmount } = render(
      <CategoryGrid
        categories={[makeCategory({ id: "c1", name: "Lokal A" })]}
        products={[makeProduct({ id: "p1", category_id: "c1" })]}
      />,
    );
    unmount();

    // Second render (simulating a different venue) is independent
    render(
      <CategoryGrid
        categories={[makeCategory({ id: "c2", name: "Lokal B" })]}
        products={[makeProduct({ id: "p2", category_id: "c2" })]}
      />,
    );
    expect(screen.getByTestId("category-name")).toHaveTextContent("Lokal B");
    expect(screen.queryByText("Lokal A")).not.toBeInTheDocument();
  });
});

// ── F149: klik na kategoriju (AS-100) ─────────────────────────────────────

describe("test_AS_100_click_on_category_shows_only_its_products", () => {
  const categories = [
    makeCategory({ id: "c1", name: "Pića" }),
    makeCategory({ id: "c2", name: "Hrana", position: 2 }),
  ];
  const products = [
    makeProduct({ id: "p1", category_id: "c1", name: "Voda", description: "Hladna", price: 1 }),
    makeProduct({ id: "p2", category_id: "c2", name: "Pita", description: "Sa sirom", price: 4 }),
  ];

  it("initially shows category cards and no products", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getAllByTestId("guest-category")).toHaveLength(2);
    expect(screen.queryByTestId("guest-product")).not.toBeInTheDocument();
  });

  it("card is a keyboard-reachable button", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getAllByRole("button", { name: /Pića|Hrana/ })).toHaveLength(2);
  });

  it("click shows name, description and price of only that category", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getAllByTestId("guest-category")[1]);
    expect(screen.getAllByTestId("guest-product")).toHaveLength(1);
    expect(screen.getByTestId("product-name")).toHaveTextContent("Pita");
    expect(screen.getByTestId("product-description")).toHaveTextContent("Sa sirom");
    expect(screen.getByTestId("product-price")).toHaveTextContent("4,00 €");
    expect(screen.queryByText("Voda")).not.toBeInTheDocument();
    expect(screen.queryByTestId("guest-category")).not.toBeInTheDocument();
  });

  it("back button returns to the category cards", async () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getAllByTestId("guest-category")[0]);
    fireEvent.click(screen.getByTestId("category-back"));
    expect(await screen.findAllByTestId("guest-category")).toHaveLength(2);
    expect(screen.queryByTestId("guest-product")).not.toBeInTheDocument();
  });

  it("browser back (popstate) returns to the category cards", async () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(screen.getAllByTestId("guest-category")[0]);
    expect(screen.getByTestId("guest-product")).toBeInTheDocument();
    window.history.back();
    await waitFor(() => expect(screen.getAllByTestId("guest-category")).toHaveLength(2));
  });
});
