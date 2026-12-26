/**
 * Unit tests for guest menu branding.
 *
 * AS-098: Meni gosta prikazuje logo i glavnu boju lokala.
 *
 * Tests:
 * - buildBrandStyle() pure function
 * - GuestHeader component rendering (logo shown/hidden, brand colour, names)
 * - Side-effect guard: other venues / other pages not affected
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { buildBrandStyle } from "@/lib/guest/branding";
import { readFileSync } from "node:fs";
import path from "node:path";
import { BottomNav } from "@/components/guest/bottom-nav";
import { CategoryGrid } from "@/components/guest/category-grid";
import { GuestHeader } from "@/components/guest/header";
import { resolveState, type GuestMenuData } from "@/lib/guest/resolve";

// Clean up the DOM after every test to prevent cross-test leakage.
afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
});

// ── buildBrandStyle pure function ─────────────────────────────────────────

describe("test_AS_098_buildBrandStyle_pure_function", () => {
  it("returns CSS variable when a hex colour is provided", () => {
    const style = buildBrandStyle("#ff6600");
    expect(style).toMatchObject({ "--brand-color": "#ff6600" });
  });

  it("returns CSS variable for another valid hex colour", () => {
    const style = buildBrandStyle("#1a2b3c");
    expect(style).toMatchObject({ "--brand-color": "#1a2b3c" });
  });

  it("returns undefined when brandColor is null", () => {
    const style = buildBrandStyle(null);
    expect(style).toBeUndefined();
  });
});

// ── GuestHeader: logo display ─────────────────────────────────────────────

describe("test_AS_098_guest_header_logo_display", () => {
  it("renders venue logo img when logoUrl is provided", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 3"
        logoUrl="https://example.com/logo.png"
      />,
    );
    const img = screen.getByTestId("venue-logo");
    expect(img).toBeInTheDocument();
    expect(new URL(img.getAttribute("src")!, "http://localhost").searchParams.get("url")).toBe("https://example.com/logo.png");
    expect(img).toHaveAttribute("alt", "Caffe Bar Test");
  });

  it("does NOT render logo img when logoUrl is null", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 3"
        logoUrl={null}
      />,
    );
    expect(screen.queryByTestId("venue-logo")).not.toBeInTheDocument();
    // F216: bez logoa stoji zamjenski znak
    expect(screen.getByTestId("venue-logo-fallback")).toBeInTheDocument();
  });
});

// ── Brand colour display (F216: boja lokala je na natpisima i dugmadima, više nema trake u zaglavlju) ──

describe("test_AS_098_brand_colour_display", () => {
  const categories = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
  const products = [{ id: "p1", category_id: "c1", name: "Sok", description: null, price: 2, is_unavailable: false, position: 1 }];
  const css = () => readFileSync(path.resolve(import.meta.dirname, "../../src/app/globals.css"), "utf8");

  it("category plaques and the cart button are painted with the venue colour", () => {
    render(<CategoryGrid categories={categories} products={products} />);
    expect(screen.getByTestId("category-name")).toHaveClass("guest-plaque");
    expect(css()).toMatch(/\.guest-plaque \{\s*background: var\(--brand-color\);\s*color: var\(--brand-contrast\);/);
    cleanup();
    render(<BottomNav tab="menu" count={1} onSelect={() => {}} />);
    expect(screen.getByTestId("cart-pill")).toHaveClass("guest-accent");
    expect(css()).toMatch(/\.guest-accent \{\s*background: var\(--brand-color\);\s*color: var\(--brand-contrast\);/);
  });

  it("without a chosen colour the theme uses orange", () => {
    expect(buildBrandStyle(null)).toBeUndefined();
    expect(css()).toMatch(/\.theme-guest \{[^}]*--brand-color: #f2a534;/);
  });
});

// ── GuestHeader: venue name and table name ────────────────────────────────

describe("test_AS_098_guest_header_names", () => {
  it("renders the venue name", () => {
    render(
      <GuestHeader
        venueName="Moj Lokal"
        tableName="Sto 7"
        logoUrl={null}
      />,
    );
    expect(screen.getByTestId("venue-name")).toHaveTextContent("Moj Lokal");
  });

  it("renders the table name in Serbian format", () => {
    render(
      <GuestHeader
        venueName="Moj Lokal"
        tableName="Sto 7"
        logoUrl={null}
      />,
    );
    // sr.json tableLabel = "Sto: {name}"
    expect(screen.getByTestId("table-name")).toHaveTextContent("Sto 7");
  });

  it("renders both logo and venue name when a logo is provided", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 1"
        logoUrl="https://example.com/logo.svg"
      />,
    );
    expect(screen.getByTestId("venue-logo")).toBeInTheDocument();
    expect(screen.getByTestId("venue-name")).toHaveTextContent("Caffe Bar Test");
  });
});

// ── Side-effect guard: branding data isolated per venue ───────────────────

describe("test_AS_098_branding_isolated_per_venue", () => {
  it("resolveState preserves brand colour per venue — different venues have independent data", () => {
    const makeData = (overrides: Partial<GuestMenuData> = {}): GuestMenuData => ({
      table_id: "t1",
      table_name: "Sto 1",
      table_is_active: true,
      venue_id: "v1",
      venue_name: "Test",
      venue_status: "trial",
      venue_logo_url: null,
      venue_brand_color: null,
      categories: [],
      products: [],
      ...overrides,
    });

    // Baza čuva samo putanju logoa (F174/F178); javni URL gradi aplikacija iz NEXT_PUBLIC_SUPABASE_URL.
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co");
    const LOGO_A = "11111111-1111-4111-8111-111111111111/logo/a.png";
    const stateA = resolveState(makeData({ venue_id: "v-A", venue_brand_color: "#aaaaaa", venue_logo_url: LOGO_A }));
    const stateB = resolveState(makeData({ venue_id: "v-B", venue_brand_color: "#bbbbbb", venue_logo_url: null }));

    expect(stateA.kind).toBe("menu");
    expect(stateB.kind).toBe("menu");

    if (stateA.kind === "menu" && stateB.kind === "menu") {
      // Venue A has its own logo + colour; Venue B has its own colour but no logo
      expect(stateA.data.venue_brand_color).toBe("#aaaaaa");
      expect(stateA.data.venue_logo_url).toBe(`https://proj.supabase.co/storage/v1/object/public/venue-images/${LOGO_A}`);
      expect(stateB.data.venue_brand_color).toBe("#bbbbbb");
      expect(stateB.data.venue_logo_url).toBeNull();
      // Venue A's logo is NOT visible in Venue B's data
      expect(stateB.data.venue_logo_url ?? "").not.toContain(LOGO_A);
    }
  });

  it("buildBrandStyle with null never leaks a colour from a previous call", () => {
    // Pure function — stateless; no cross-call contamination
    const withColor = buildBrandStyle("#ff0000");
    const withNull = buildBrandStyle(null);
    expect(withColor).toMatchObject({ "--brand-color": "#ff0000" });
    expect(withNull).toBeUndefined();
  });
});

// ── Error state: brand colour not shown when venue is disabled ────────────

describe("test_AS_098_brand_not_shown_in_error_states", () => {
  it("resolveState for disabled venue does not reach the menu + header path", () => {
    const raw: GuestMenuData = {
      table_id: "t1",
      table_name: "Sto 1",
      table_is_active: true,
      venue_id: "v1",
      venue_name: "Zatvoren Lokal",
      venue_status: "disabled",
      venue_logo_url: "https://example.com/logo.png",
      venue_brand_color: "#ff0000",
      categories: [],
      products: [],
    };
    const state = resolveState(raw);
    // Disabled state — the menu (and GuestHeader) is never rendered
    expect(state.kind).toBe("disabled");
    expect(state.kind).not.toBe("menu");
  });
});
