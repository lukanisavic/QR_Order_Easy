import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  res: { data: [] as unknown[] | null, error: null as unknown },
  eqs: [] as [string, unknown][],
  orders: [] as string[],
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => (sr.PanelCategories as unknown as Record<string, string>)[k] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/app/panel/kategorije/actions", () => ({ createCategoryAction: vi.fn(), deleteCategoryAction: vi.fn(), renameCategoryAction: vi.fn(), reorderCategoriesAction: vi.fn(), categoryProductCountAction: vi.fn() }));
vi.mock("@/app/panel/kategorije/image-action", () => ({ selectGalleryImageAction: vi.fn(), confirmCategoryImageAction: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      select: () => ({
        eq: (c: string, v: unknown) => {
          m.eqs.push([c, v]);
          const q: { order: (c: string) => unknown; then: (r: (v: unknown) => void) => void } = {
            order: (c: string) => {
              m.orders.push(c);
              return q;
            },
            then: (r) => r(m.res),
          };
          return q;
        },
      }),
    }),
  }),
}));
import { CategoriesSection } from "@/components/panel/categories-section";

const show = async () =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      {await CategoriesSection()}
    </NextIntlClientProvider>,
  );
beforeEach(() => {
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.res = { data: [], error: null };
  m.eqs = [];
  m.orders = [];
});
afterEach(cleanup);

describe("CategoriesSection", () => {
  it("test_AS_063_reads_only_own_venue_and_renders_categories_with_counts", async () => {
    m.res = { data: [{ id: "c1", name: "Pića", position: 1, image_url: null, products: [{ count: 3 }] }, { id: "c2", name: "Hrana", position: 2, image_url: null, products: [] }], error: null };
    await show();
    expect(m.eqs).toEqual([["venue_id", "v1"]]);
    // AS-066: stabilan redosljed — position, pa created_at, pa id kao tie-breaker
    expect(m.orders).toEqual(["position", "created_at", "id"]);
    expect(screen.getByText("Pića")).toBeInTheDocument();
    expect(screen.getByText("Hrana")).toBeInTheDocument();
    expect(screen.getByText(/3 proizvoda/)).toBeInTheDocument();
    expect(screen.getByText(/nema proizvoda/)).toBeInTheDocument();
  });
  it("test_AS_063_failure_load_error_shows_alert", async () => {
    m.res = { data: null, error: new Error("x") };
    await show();
    expect(screen.getByTestId("categories-error")).toBeInTheDocument();
  });
  it("test_AS_063_failure_not_allowed_renders_nothing_and_reads_nothing", async () => {
    m.access = { kind: "anonymous" };
    const { container } = await show();
    expect(container).toBeEmptyDOMElement();
    expect(m.eqs).toHaveLength(0);
  });
  it("test_AS_063_null_data_renders_empty_state", async () => {
    m.res = { data: null, error: null };
    await show();
    expect(screen.queryByTestId("categories-error")).toBeNull();
  });
});
