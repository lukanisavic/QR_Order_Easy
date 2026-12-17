import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import { ProductList } from "@/components/guest/product-list";
import { CategoryGrid } from "@/components/guest/category-grid";
import type { GuestProduct } from "@/lib/guest/resolve";

afterEach(cleanup);

const mk = (o: Partial<GuestProduct> = {}): GuestProduct => ({
  id: "p1", category_id: "c1", name: "Espresso", description: "Jak", price: 3.5,
  is_unavailable: false, position: 1, ...o,
});

describe("AS-100 proizvodi kategorije", () => {
  it("test_AS_100_shows_name_description_price", () => {
    render(<ProductList products={[mk()]} />);
    expect(screen.getByTestId("product-name")).toHaveTextContent("Espresso");
    expect(screen.getByTestId("product-description")).toHaveTextContent("Jak");
    expect(screen.getByTestId("product-price")).toHaveTextContent("3,50 €");
  });
  it("test_AS_100_category_card_lists_only_its_products", () => {
    render(
      <CategoryGrid
        categories={[
          { id: "c1", name: "A", image_url: null, position: 1 },
          { id: "c2", name: "B", image_url: null, position: 2 },
        ] as never}
        products={[mk(), mk({ id: "p2", category_id: "c2", name: "Pivo" })]}
      />,
    );
    const cards = screen.getAllByTestId("guest-category");
    expect(within(cards[0]).queryByText("Pivo")).toBeNull();
    expect(within(cards[1]).getByText("Pivo")).toBeInTheDocument();
  });
  it("test_AS_100_empty_list_renders_no_items", () => {
    render(<ProductList products={[]} />);
    expect(screen.queryAllByTestId("guest-product")).toHaveLength(0);
  });
});

describe("AS-079 nedostupan proizvod", () => {
  it("test_AS_079_unavailable_product_marked_and_has_no_add_button", () => {
    const onAdd = vi.fn();
    render(<ProductList products={[mk({ is_unavailable: true })]} onAdd={onAdd} />);
    expect(screen.getByTestId("product-unavailable")).toHaveTextContent("Nije dostupno");
    expect(screen.queryByTestId("product-add")).toBeNull();
    expect(onAdd).not.toHaveBeenCalled();
  });
  it("test_AS_079_available_product_can_be_added", () => {
    const onAdd = vi.fn();
    render(<ProductList products={[mk()]} onAdd={onAdd} />);
    fireEvent.click(screen.getByTestId("product-add"));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});

describe("AS-076 format cijene", () => {
  it("test_AS_076_prices_use_euro_comma_format", () => {
    render(<ProductList products={[mk({ id: "a", price: 3.5 }), mk({ id: "b", price: 12 })]} />);
    const prices = screen.getAllByTestId("product-price").map((e) => e.textContent?.replace(/\u00a0/g, " "));
    expect(prices).toEqual(["3,50 €", "12,00 €"]);
  });
});
