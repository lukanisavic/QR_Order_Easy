// F072: statistika lokala u detalju lokala (superadmin). Stanja: uspjeh, prazno, greška, 404, zabrana.
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  role: vi.fn(),
  venue: { data: { id: "v", name: "Bar Test" } as unknown, error: null as unknown },
  load: vi.fn(),
  notFound: vi.fn(() => { throw new Error("NEXT_NOT_FOUND"); }),
}));
vi.mock("next/navigation", () => ({ notFound: m.notFound }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string, v?: Record<string, unknown>) => {
    const s = ((sr as unknown as Record<string, Record<string, string>>)[ns])[k] ?? k;
    return v ? s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v[n])) : s;
  },
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: m.role }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.load(...a) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => m.venue }) }) }) }),
}));
import { VenueStatsSection } from "@/components/admin/venue-stats-section";

const V = "22222222-2222-4222-8222-222222222222";
const show = async (id = V, period?: string) =>
  render(<NextIntlClientProvider locale="sr" messages={sr}>{await VenueStatsSection({ venueId: id, period })}</NextIntlClientProvider>);
const data = (over: Record<string, unknown> = {}) => ({
  ok: true,
  data: { counts: { today: 2, week: 5, month: 9 }, serveMinutes: { today: 4, week: null, month: 6 }, best: [{ productName: "Espreso", quantity: 7 }, { productName: "Kafa", quantity: 3 }], chart: [], ...over },
});
beforeEach(() => {
  vi.clearAllMocks();
  m.role.mockResolvedValue({ kind: "superadmin" });
  m.venue = { data: { id: V, name: "Bar Test" }, error: null };
  m.load.mockResolvedValue(data());
});
afterEach(cleanup);

describe("F072 detalj lokala: statistika", () => {
  it("test_AS_051_superadmin_sees_order_count_best_sellers_and_serve_time", async () => {
    await show();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Bar Test");
    expect(screen.getByTestId("admin-stats-count-today").textContent).toContain("2");
    expect(screen.getByTestId("admin-stats-count-week").textContent).toContain("5");
    expect(screen.getByTestId("admin-stats-count-month").textContent).toContain("9");
    expect(screen.getByTestId("admin-stats-serve-today").textContent).toContain("4");
    expect(screen.getByTestId("admin-stats-serve-week").textContent).toContain(sr.PanelStats.serveNone);
    const list = screen.getByTestId("admin-stats-best-list");
    expect(list.textContent).toContain("1. Espreso");
    expect(list.textContent).toContain("2. Kafa");
    expect(m.load.mock.calls[0][1]).toBe(V); // samo izabrani lokal
  });
  it("test_AS_051_period_param_is_passed_and_marked_active", async () => {
    await show(V, "prev_month");
    expect(m.load.mock.calls[0][3]).toBe("prev_month");
    expect(screen.getByTestId("admin-stats-period-prev_month").getAttribute("aria-current")).toBe("true");
    expect(screen.getByTestId("admin-stats-period-today").getAttribute("href")).toBe(`/admin/lokali/${V}?period=today`);
    cleanup();
    await show(V, "zlo");
    expect(m.load.mock.calls[1][3]).toBe("7d");
  });
  it("test_AS_051_empty_state_when_no_best_sellers", async () => {
    m.load.mockResolvedValue(data({ best: [] }));
    await show();
    expect(screen.getByTestId("admin-stats-best-empty")).toBeTruthy();
    expect(screen.queryByTestId("admin-stats-best-list")).toBeNull();
  });
  it("test_AS_051_load_failure_shows_error_alert", async () => {
    m.load.mockResolvedValue({ ok: false });
    await show();
    expect(screen.getByRole("alert").textContent).toBe(sr.AdminVenueStats.loadError);
  });
  it("test_AS_051_venue_query_error_shows_error_alert_without_loading_stats", async () => {
    m.venue = { data: null, error: { message: "x" } };
    await show();
    expect(screen.getByTestId("admin-stats-error")).toBeTruthy();
    expect(m.load).not.toHaveBeenCalled();
  });
  it("test_AS_051_unknown_or_malformed_venue_is_not_found", async () => {
    await expect(show("nije-uuid")).rejects.toThrow("NEXT_NOT_FOUND");
    m.venue = { data: null, error: null };
    await expect(show()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(m.load).not.toHaveBeenCalled();
  });
  it("test_AS_051_non_superadmin_is_rejected_before_any_data_is_read", async () => {
    m.role.mockRejectedValue(new Error("REDIRECT"));
    await expect(show()).rejects.toThrow("REDIRECT");
    expect(m.role).toHaveBeenCalledWith("admin");
    expect(m.load).not.toHaveBeenCalled();
  });
});
