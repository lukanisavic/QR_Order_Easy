// F070: prosječno vrijeme posluženja (čiste funkcije + prikaz u minutama).
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { aggregateVenueStats } from "@/lib/stats/aggregate";
import { avgServeSecondsOf, toServeMinutes } from "@/lib/stats/serve-time";

const m = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string, v?: Record<string, unknown>) => {
    const s = (sr.PanelStats as unknown as Record<string, string>)[k] ?? k;
    return v ? s.replace(/\{(\w+)\}/g, (_, n) => String(v[n])) : s;
  },
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => ({ kind: "allowed", role: "owner", venueId: "v1" }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.load(...a) }));
import { OwnerStatsSection } from "@/components/panel/owner-stats-section";

afterEach(() => { cleanup(); m.load.mockReset(); });
const wrap = (ui: React.ReactNode) => <NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>;
const row = (day: string, served: number, rejected: number, sum: number) => ({ day, orders_count: served + rejected, served_count: served, rejected_count: rejected, serve_seconds_sum: sum });

describe("F070 serve-time", () => {
  it("test_AS_151_average_is_weighted_by_served_orders_across_periods", () => {
    // 1 porudžbina od 300 s u jednom mjesecu, 3 od po 100 s u drugom: (300+300)/4 = 150 s
    const totals = aggregateVenueStats([row("2026-09-30", 1, 0, 300), row("2026-10-01", 3, 0, 300)], "month");
    expect(avgServeSecondsOf(totals)).toBe(150);
    expect(avgServeSecondsOf([])).toBeNull();
  });
  it("test_AS_151_seconds_shown_as_minutes_with_one_decimal", () => {
    expect(toServeMinutes(300)).toBe(5);
    expect(toServeMinutes(330)).toBe(5.5);
    expect(toServeMinutes(0)).toBe(0);
    expect(toServeMinutes(null)).toBeNull();
    expect(toServeMinutes(-1)).toBeNull();
    expect(toServeMinutes(Number.NaN)).toBeNull();
  });
  it("test_AS_152_rejected_orders_do_not_change_average", () => {
    const only = aggregateVenueStats([row("2026-10-14", 1, 0, 300)], "week");
    const withRejected = aggregateVenueStats([row("2026-10-14", 1, 4, 300)], "week");
    expect(avgServeSecondsOf(withRejected)).toBe(avgServeSecondsOf(only));
    expect(avgServeSecondsOf(aggregateVenueStats([row("2026-10-14", 0, 3, 0)], "week"))).toBeNull();
  });
  it("test_AS_151_section_shows_average_in_minutes_and_dash_when_none", async () => {
    m.load.mockResolvedValue({ ok: true, data: { counts: { today: 1, week: 1, month: 1 }, serveMinutes: { today: 5.5, week: null, month: 7 }, best: [], chart: [] } });
    render(wrap(await OwnerStatsSection({})));
    expect(screen.getByTestId("stats-serve-today").textContent).toContain("5.5 min");
    expect(screen.getByTestId("stats-serve-month").textContent).toContain("7 min");
    expect(screen.getByTestId("stats-serve-week").textContent).toContain("—");
  });
});
