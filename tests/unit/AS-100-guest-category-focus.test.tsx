/**
 * F162 (AS-100): fokus tastature i istorija pri otvaranju/zatvaranju kategorije gosta.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CategoryGrid } from "@/components/guest/category-grid";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

const categories: GuestCategory[] = [
  { id: "c1", name: "Pića", position: 1, image_url: null },
  { id: "c2", name: "Hrana", position: 2, image_url: null },
];
const products: GuestProduct[] = [
  { id: "p1", category_id: "c1", name: "Voda", description: "Hladna", price: 1, is_unavailable: false, position: 1 },
  { id: "p2", category_id: "c2", name: "Pita", description: "Sa sirom", price: 4, is_unavailable: false, position: 1 },
];

const card = (id: string) =>
  screen.getAllByTestId("guest-category").find((e) => e.getAttribute("data-category-id") === id)!;

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});
afterEach(() => cleanup());

describe("test_AS_100_focus", () => {
  it("test_AS_100_first_load_does_not_move_focus", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    expect(document.activeElement).toBe(document.body);
  });

  it("test_AS_100_opening_category_focuses_its_heading", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(card("c2"));
    const h = screen.getByTestId("selected-category-name");
    expect(h).toHaveAttribute("tabindex", "-1");
    expect(document.activeElement).toBe(h);
  });

  it("test_AS_100_back_button_focuses_the_card_it_came_from", async () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(card("c2"));
    fireEvent.click(screen.getByTestId("category-back"));
    await waitFor(() => expect(screen.getAllByTestId("guest-category")).toHaveLength(2));
    await waitFor(() => expect(document.activeElement).toBe(card("c2")));
  });

  it("test_AS_100_browser_back_focuses_the_card_it_came_from", async () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(card("c1"));
    act(() => {
      window.history.back();
    });
    await waitFor(() => expect(screen.getAllByTestId("guest-category")).toHaveLength(2));
    await waitFor(() => expect(document.activeElement).toBe(card("c1")));
  });
});

describe("test_AS_100_history", () => {
  it("test_AS_100_reload_inside_category_restores_same_category_without_focus_jump", () => {
    window.history.replaceState({ guestCategory: "c2" }, "", "/");
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getByTestId("category-products")).toHaveAttribute("data-category-id", "c2");
    expect(screen.getByTestId("product-name")).toHaveTextContent("Pita");
    expect(document.activeElement).toBe(document.body);
  });

  it("test_AS_100_after_reload_first_back_returns_to_cards_without_extra_history_entry", async () => {
    window.history.replaceState({ guestCategory: "c1" }, "", "/");
    const before = window.history.length;
    render(<CategoryGrid categories={categories} products={products} />);
    expect(window.history.length).toBe(before);
    fireEvent.click(screen.getByTestId("category-back"));
    // uz stari kod ovaj klik je samo skidao stavku viška i ostajao u kategoriji
    await waitFor(() => expect(screen.getAllByTestId("guest-category")).toHaveLength(2));
    expect(screen.queryByTestId("category-products")).not.toBeInTheDocument();
  });

  it("test_AS_100_forward_reopens_the_category", async () => {
    render(<CategoryGrid categories={categories} products={products} />);
    fireEvent.click(card("c2"));
    act(() => {
      window.history.back();
    });
    await waitFor(() => expect(screen.getAllByTestId("guest-category")).toHaveLength(2));
    act(() => {
      window.history.forward();
    });
    await waitFor(() => expect(screen.getByTestId("category-products")).toHaveAttribute("data-category-id", "c2"));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("selected-category-name")));
  });

  it("test_AS_100_stale_category_in_history_shows_cards_and_clears_entry", () => {
    window.history.replaceState({ guestCategory: "gone", keep: 1 }, "", "/");
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getAllByTestId("guest-category")).toHaveLength(2);
    expect(window.history.state).toEqual({ keep: 1 });
  });

  it("test_AS_100_empty_category_in_history_shows_cards_and_clears_entry", () => {
    window.history.replaceState({ guestCategory: "c2" }, "", "/");
    render(<CategoryGrid categories={categories} products={[products[0]]} />);
    expect(screen.getAllByTestId("guest-category")).toHaveLength(1);
    expect(window.history.state?.guestCategory).toBeUndefined();
  });
});
