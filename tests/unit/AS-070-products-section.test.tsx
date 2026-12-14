import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  cats: { data: [{ id: "c1", name: "Pića" }], error: null as unknown },
  prods: { data: [{ id: "p1", category_id: "c1", name: "Kafa", description: null, price: "3.50" }] as unknown[], error: null as unknown },
  eqs: [] as [string, string, unknown][],
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.PanelProducts as unknown as Record<string, string>)[key],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/app/panel/proizvodi/actions", () => ({ createProductAction: vi.fn(), updateProductAction: vi.fn(), deleteProductAction: vi.fn(), setProductHiddenAction: vi.fn(), updateProductPriceAction: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (c: string, v: unknown) => {
          m.eqs.push([table, c, v]);
          const res = table === "categories" ? m.cats : m.prods;
          const q: { order: () => unknown; then: (r: (v: unknown) => void) => void } = { order: () => q, then: (r) => r(res) };
          return q;
        },
      }),
    }),
  }),
}));

import { ProductsSection } from "@/components/panel/products-section";

const show = async () =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      {await ProductsSection()}
    </NextIntlClientProvider>,
  );
beforeEach(() => {
  cleanup();
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.cats = { data: [{ id: "c1", name: "Pića" }], error: null };
  m.prods = { data: [{ id: "p1", category_id: "c1", name: "Kafa", description: null, price: "3.50", is_hidden: true }], error: null };
  m.eqs = [];
});

describe("ProductsSection", () => {
  it("test_AS_076_reads_only_own_venue_and_renders_euro_price", async () => {
    await show();
    expect(m.eqs).toEqual([["categories", "venue_id", "v1"], ["products", "venue_id", "v1"]]);
    expect(screen.getByTestId("product-price")).toHaveTextContent("3,50 €");
  });
  it("test_AS_070_failure_load_error_shows_alert", async () => {
    m.prods = { data: [], error: new Error("x") };
    await show();
    expect(screen.getByTestId("products-error")).toHaveTextContent("Proizvode nije moguće učitati");
  });
  it("test_AS_070_failure_not_allowed_renders_nothing_and_reads_nothing", async () => {
    m.access = { kind: "anonymous" };
    const { container } = await show();
    expect(container).toBeEmptyDOMElement();
    expect(m.eqs).toHaveLength(0);
  });
  it("test_AS_070_null_data_renders_no_categories_state", async () => {
    m.cats = { data: null as never, error: null };
    m.prods = { data: null as never, error: null };
    await show();
    expect(screen.getByTestId("products-no-categories")).toBeInTheDocument();
  });
});

describe("ProductsSection hidden flag", () => {
  it("test_AS_074_section_passes_is_hidden_so_hidden_badge_and_show_button_render", async () => {
    await show();
    expect(screen.getByTestId("product-hidden-badge")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Prikaži proizvod Kafa" })).toBeInTheDocument();
  });
});
