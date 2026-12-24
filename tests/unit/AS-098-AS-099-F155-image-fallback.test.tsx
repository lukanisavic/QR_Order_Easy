import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GuestHeader } from "@/components/guest/header";
import { CategoryGrid } from "@/components/guest/category-grid";

afterEach(cleanup);

describe("F155 rezervni prikaz slika", () => {
  it("test_AS_098_broken_logo_is_removed_and_venue_name_and_brand_bar_stay", () => {
    render(<GuestHeader venueName="Kafić" tableName="Sto 1" logoUrl="https://example.invalid/nema.png" brandColor="#ff6600" />);
    const logo = screen.getByTestId("venue-logo");
    fireEvent.error(logo);
    expect(screen.queryByTestId("venue-logo")).toBeNull();
    expect(screen.getByTestId("venue-name")).toHaveTextContent("Kafić");
    expect(screen.getByTestId("brand-color-bar")).toBeInTheDocument();
  });

  it("test_AS_098_working_logo_is_shown_with_alt_text", () => {
    render(<GuestHeader venueName="Kafić" tableName="Sto 1" logoUrl="https://example.invalid/logo.png" brandColor={null} />);
    expect(screen.getByTestId("venue-logo")).toHaveAttribute("alt", "Kafić");
  });

  const cats = [
    { id: "c1", name: "Pića", position: 1, image_url: "/galerija/a.jpg" },
    { id: "c2", name: "Hrana", position: 2, image_url: null },
  ];
  const prods = [
    { id: "p1", category_id: "c1", name: "Sok", description: null, price: 2, is_unavailable: false, position: 1 },
    { id: "p2", category_id: "c2", name: "Pita", description: null, price: 3, is_unavailable: false, position: 1 },
  ];

  it("test_AS_099_category_without_image_has_no_grey_bar_and_broken_image_is_removed", () => {
    render(<CategoryGrid categories={cats} products={prods} />);
    expect(screen.queryByTestId("category-image-placeholder")).toBeNull();
    const images = screen.getAllByTestId("category-image");
    expect(images).toHaveLength(1); // samo kategorija sa slikom
    fireEvent.error(images[0]);
    expect(screen.queryByTestId("category-image")).toBeNull();
    expect(screen.getAllByTestId("category-name").map((n) => n.textContent)).toEqual(["Pića", "Hrana"]);
  });
});
