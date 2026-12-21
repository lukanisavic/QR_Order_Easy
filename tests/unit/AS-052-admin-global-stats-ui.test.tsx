// F073: zbirna statistika platforme (superadmin). Stanja: uspjeh, prazno, greška RPC, neispravan oblik, zabrana.
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { parsePlatformStats } from "@/lib/admin/platform-stats";

const m = vi.hoisted(() => ({
  role: vi.fn(),
  rpc: vi.fn(),
  capture: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) => ((sr as unknown as Record<string, Record<string, string>>)[ns])[k] ?? k,
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: m.role }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: m.rpc }) }));
import { GlobalStats, GlobalStatsSkeleton } from "@/components/admin/global-stats";

const show = async () => render(<NextIntlClientProvider locale="sr" messages={sr}>{await GlobalStats()}</NextIntlClientProvider>);
beforeEach(() => {
  vi.clearAllMocks();
  m.role.mockResolvedValue({ kind: "superadmin" });
  m.rpc.mockResolvedValue({ data: { venues_by_status: { pending: 2, active: 5, trial: 1 }, orders_total: 123 }, error: null });
});
afterEach(cleanup);

describe("F073 zbirna statistika platforme", () => {
  it("test_AS_052_superadmin_sees_venue_count_per_status_and_total_orders", async () => {
    await show();
    expect(m.rpc).toHaveBeenCalledTimes(1);
    expect(m.rpc).toHaveBeenCalledWith("admin_platform_stats");
    expect(screen.getByTestId("global-stats-status-pending").textContent).toContain("2");
    expect(screen.getByTestId("global-stats-status-active").textContent).toContain("5");
    expect(screen.getByTestId("global-stats-status-trial").textContent).toContain("1");
    expect(screen.getByTestId("global-stats-status-disabled").textContent).toContain("0");
    expect(screen.getByTestId("global-stats-status-rejected").textContent).toContain("0");
    expect(screen.getByTestId("global-stats-orders").textContent).toContain("123");
  });

  it("test_AS_052_empty_platform_shows_message_and_zero_orders", async () => {
    m.rpc.mockResolvedValue({ data: { venues_by_status: {}, orders_total: 0 }, error: null });
    await show();
    expect(screen.getByTestId("global-stats-empty")).toBeTruthy();
    expect(screen.getByTestId("global-stats-orders").textContent).toContain("0");
  });

  it("test_AS_052_rpc_error_shows_alert_and_reports_to_sentry", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { message: "net" } });
    await show();
    expect(screen.getByRole("alert").textContent).toBe(sr.AdminGlobalStats.loadError);
    expect(m.capture).toHaveBeenCalled();
  });

  it("test_AS_052_malformed_response_shows_alert", async () => {
    m.rpc.mockResolvedValue({ data: { venues_by_status: "x" }, error: null });
    await show();
    expect(screen.getByTestId("global-stats-error")).toBeTruthy();
  });

  it("test_AS_052_non_superadmin_is_rejected_before_any_query", async () => {
    m.role.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(GlobalStats()).rejects.toThrow("NEXT_REDIRECT");
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("test_AS_052_skeleton_renders_and_parser_ignores_unknown_statuses", () => {
    render(<GlobalStatsSkeleton />);
    expect(screen.getByTestId("global-stats-skeleton")).toBeTruthy();
    const p = parsePlatformStats({ venues_by_status: { active: "3", bogus: 9 }, orders_total: "7" });
    expect(p?.venuesTotal).toBe(3);
    expect(p?.ordersTotal).toBe(7);
    expect(parsePlatformStats(null)).toBeNull();
  });
});
