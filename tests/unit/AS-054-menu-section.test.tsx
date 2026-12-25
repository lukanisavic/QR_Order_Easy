import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  role: vi.fn(),
  venue: { data: { id: "v", name: "Bar Test" } as unknown, error: null as unknown },
  cats: { data: [] as unknown[], error: null as unknown },
  prods: { data: [] as unknown[], error: null as unknown },
  eqs: [] as [string, string, unknown][],
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("next/navigation", () => ({ notFound: m.notFound, useRouter: () => ({ refresh: () => {} }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string, v?: Record<string, string>) => ((sr.AdminMenu as unknown as Record<string, string>)[k] ?? k).replace("{name}", v?.name ?? ""),
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: m.role }));
vi.mock("@/app/admin/lokali/[id]/meni/actions", () => {
  const f = () => vi.fn();
  return { adminCreateCategoryAction: f(), adminCreateProductAction: f(), adminDeleteCategoryAction: f(), adminDeleteProductAction: f(), adminReorderCategoriesAction: f(), adminCategoryProductCountAction: f(), adminRenameCategoryAction: f(), adminSetProductHiddenAction: f(), adminUpdateProductAction: f(), adminUpdateProductPriceAction: f() };
});
vi.mock("@/components/panel/categories-manager", () => ({ CategoriesManager: ({ categories }: { categories: unknown[] }) => <div data-testid="cm">{categories.length}</div> }));
vi.mock("@/components/panel/products-manager", () => ({ ProductsManager: ({ products }: { products: unknown[] }) => <div data-testid="pm">{products.length}</div> }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (c: string, v: unknown) => {
          m.eqs.push([table, c, v]);
          const base = table === "categories" ? m.cats : m.prods;
          const q: { order: () => unknown; maybeSingle: () => Promise<unknown>; then: (r: (v: unknown) => void) => void } = { order: () => q, maybeSingle: async () => m.venue, then: (r) => r(base) };
          return q;
        },
      }),
    }),
  }),
}));
import { VenueMenuSection } from "@/components/admin/venue-menu-section";

const V = "22222222-2222-4222-8222-222222222222";
const show = async (id = V) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      {await VenueMenuSection({ venueId: id })}
    </NextIntlClientProvider>,
  );
beforeEach(() => {
  vi.clearAllMocks();
  m.role.mockResolvedValue({ kind: "superadmin" });
  m.venue = { data: { id: V, name: "Bar Test" }, error: null };
  m.cats = { data: [{ id: "c", name: "Pića", position: 1, image_url: null, products: [{ count: 1 }] }], error: null };
  m.prods = { data: [{ id: "p", category_id: "c", name: "Espreso", description: null, price: 3.5, is_hidden: false }], error: null };
  m.eqs = [];
});
afterEach(cleanup);

describe("AS-054 admin menu section", () => {
  it("test_AS_054_requires_admin_role_and_reads_only_chosen_venue", async () => {
    await show();
    expect(m.role).toHaveBeenCalledWith("admin");
    expect(m.eqs.filter(([t]) => t !== "venues").every(([, c, v]) => c === "venue_id" && v === V)).toBe(true);
    expect(screen.getByRole("heading", { name: "Meni lokala: Bar Test" })).toBeTruthy();
    expect(screen.getByTestId("cm").textContent).toBe("1");
    expect(screen.getByTestId("pm").textContent).toBe("1");
  });
  it("test_AS_054_unknown_venue_or_bad_id_is_not_found", async () => {
    m.venue = { data: null, error: null };
    await expect(show()).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(show("zzz")).rejects.toThrow("NEXT_NOT_FOUND");
  });
  it("test_AS_054_load_error_shows_alert_without_managers", async () => {
    m.cats = { data: [], error: { message: "x" } };
    await show();
    expect(screen.getByTestId("admin-menu-error").textContent).toContain("nije mogao učitati");
    expect(screen.queryByTestId("cm")).toBeNull();
  });
  it("test_AS_054_role_guard_redirect_propagates", async () => {
    m.role.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(show()).rejects.toThrow("NEXT_REDIRECT");
    expect(m.eqs).toHaveLength(0);
  });
});
