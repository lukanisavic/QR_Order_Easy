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
        brandColor={null}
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
        brandColor={null}
      />,
    );
    expect(screen.queryByTestId("venue-logo")).not.toBeInTheDocument();
  });
});

// ── GuestHeader: brand colour display ────────────────────────────────────

describe("test_AS_098_guest_header_brand_colour_display", () => {
  it("renders accent bar when brandColor is provided", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 3"
        logoUrl={null}
        brandColor="#ff6600"
      />,
    );
    expect(screen.getByTestId("brand-color-bar")).toBeInTheDocument();
  });

  it("does NOT render accent bar when brandColor is null", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 3"
        logoUrl={null}
        brandColor={null}
      />,
    );
    expect(screen.queryByTestId("brand-color-bar")).not.toBeInTheDocument();
  });

  it("accent bar uses var(--brand-color) so it tracks the CSS variable", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 3"
        logoUrl={null}
        brandColor="#aabbcc"
      />,
    );
    const bar = screen.getByTestId("brand-color-bar") as HTMLElement;
    // The bar references var(--brand-color) via inline style.
    // toHaveStyle() tries to resolve the variable so we read the raw attribute.
    expect(bar.getAttribute("style")).toContain("var(--brand-color)");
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
        brandColor={null}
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
        brandColor={null}
      />,
    );
    // sr.json tableLabel = "Sto: {name}"
    expect(screen.getByTestId("table-name")).toHaveTextContent("Sto 7");
  });

  it("renders both logo and brand accent when both are provided", () => {
    render(
      <GuestHeader
        venueName="Caffe Bar Test"
        tableName="Sto 1"
        logoUrl="https://example.com/logo.svg"
        brandColor="#123456"
      />,
    );
    expect(screen.getByTestId("venue-logo")).toBeInTheDocument();
    expect(screen.getByTestId("brand-color-bar")).toBeInTheDocument();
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
