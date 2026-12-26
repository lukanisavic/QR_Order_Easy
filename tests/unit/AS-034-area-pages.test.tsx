import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (key: string) => (sr as unknown as Record<string, Record<string, string>>)[ns][key],
}));
vi.mock("@/components/auth/page-guard", () => ({ PageGuard: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/auth/logout", () => ({ logout: vi.fn() }));
vi.mock("@/components/admin/venues-section", () => ({ VenuesSection: () => null, VenuesSkeleton: () => null }));
vi.mock("@/components/admin/trial-expiring", () => ({ TrialExpiring: () => null, TrialExpiringSkeleton: () => null }));
vi.mock("@/components/admin/global-stats", () => ({ GlobalStats: () => null, GlobalStatsSkeleton: () => null }));
vi.mock("@/components/panel/categories-section", () => ({ CategoriesSection: () => null }));
vi.mock("@/components/panel/products-section", () => ({ ProductsSection: () => null }));
vi.mock("@/components/panel/tables-section", () => ({ TablesSection: () => null }));
vi.mock("@/components/panel/staff-section", () => ({ StaffSection: () => null }));
vi.mock("@/components/panel/venue-settings-section", () => ({ VenueSettingsSection: () => null }));
// F219: naslov početne vlasnika je ime lokala (server komponenta; bez imena „Panel lokala“), grafik sedmice ima svoje naslove.
vi.mock("@/components/panel/home-title", () => ({ HomeTitle: () => <h1>Panel lokala</h1> }));
vi.mock("@/components/panel/week-chart", () => ({ HomeWeek: () => null }));
vi.mock("@/components/panel/home-summary", () => ({ HomeSummary: () => null, HomeSummarySkeleton: () => null }));
vi.mock("@/components/panel/owner-stats-section", () => ({ OwnerStatsSection: () => null }));
vi.mock("@/components/panel/qr-pdf-section", () => ({ QrPdfSection: () => null }));
vi.mock("@/components/staff/active-orders", () => ({ ActiveOrders: () => null }));

import AdminPage from "@/app/admin/page";
import PanelPage from "@/app/panel/page";
import OsobljePage from "@/app/osoblje/page";
import Proizvodi from "@/app/panel/proizvodi/page";
import Kategorije from "@/app/panel/kategorije/page";
import Stolovi from "@/app/panel/stolovi/page";
import Zaposleni from "@/app/panel/zaposleni/page";
import Statistika from "@/app/panel/statistika/page";
import Podesavanja from "@/app/panel/podesavanja/page";

afterEach(cleanup);

describe("početne stranice po ulozi", () => {
  it.each([
    ["admin", AdminPage, "Superadmin panel"],
    ["panel", PanelPage, "Panel lokala"],
    ["osoblje", OsobljePage, "Aktivne porudžbine"],
  ] as const)("test_AS_034_%s_page_shows_title_and_logout", async (_n, Page, title) => {
    render(await Page());
    expect(screen.getByRole("heading")).toHaveTextContent(title);
    expect(screen.getByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
  });
  it("test_AS_038_owner_subpages_render", async () => {
    for (const P of [Proizvodi, Kategorije, Stolovi, Zaposleni, Statistika, Podesavanja]) {
      const { container } = render(await P());
      expect(container.querySelector("[data-page]")).not.toBeNull();
    }
  });
});
