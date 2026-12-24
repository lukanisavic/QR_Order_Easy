// F070: prosječno vrijeme posluženja (čiste funkcije + prikaz u minutama).
import { cleanup, render, screen } from "@testing-library/react";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";
import type { VenueTotals } from "@/lib/stats/aggregate";
import { avgServeSecondsOf, toServeMinutes } from "@/lib/stats/serve-time";

const m = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string, v?: Record<string, unknown>) => {
    const s = (sr.PanelStats as unknown as Record<string, string>)[k] ?? k;
    return v ? s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v[n])) : s;
  },
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => ({ kind: "allowed", role: "owner", venueId: "v1" }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.load(...a) }));
import { OwnerStatsSection } from "@/components/panel/owner-stats-section";

afterEach(() => { cleanup(); m.load.mockReset(); });
const wrap = (ui: React.ReactNode) => <NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>;
// Zbirove po razdoblju računa baza (RPC); ovdje se grade gotovi redovi kakvi stižu iz fetchVenueStats.
const row = (start: string, served: number, rejected: number, sum: number): VenueTotals => ({ start, orders: served + rejected, served, rejected, serveSecondsSum: sum, avgServeSeconds: served > 0 ? Math.round(sum / served) : null });

describe("F070 serve-time", () => {
  it("test_AS_151_average_is_weighted_by_served_orders_across_periods", () => {
    // 1 porudžbina od 300 s u jednom mjesecu, 3 od po 100 s u drugom: (300+300)/4 = 150 s
    const totals = [row("2026-09-01", 1, 0, 300), row("2026-10-01", 3, 0, 300)];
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
    const only = [row("2026-10-12", 1, 0, 300)];
    const withRejected = [row("2026-10-12", 1, 4, 300)];
    expect(avgServeSecondsOf(withRejected)).toBe(avgServeSecondsOf(only));
    expect(avgServeSecondsOf([row("2026-10-12", 0, 3, 0)])).toBeNull();
  });
  it("test_AS_151_section_shows_average_in_minutes_and_dash_when_none", async () => {
    m.load.mockResolvedValue({ ok: true, data: { counts: { today: 1, week: 1, month: 1 }, serveMinutes: { today: 5.5, week: null, month: 7 }, best: [], chart: [] } });
    render(wrap(await OwnerStatsSection({})));
    expect(screen.getByTestId("stats-serve-today").textContent).toContain("5.5 min");
    expect(screen.getByTestId("stats-serve-month").textContent).toContain("7 min");
    expect(screen.getByTestId("stats-serve-week").textContent).toContain("—");
  });
  it("test_AS_151_average_minutes_use_the_decimal_separator_of_the_language", () => {
    // Pravo formatiranje poruka (bez lažnog prevoda): sr zarez, en tačka; i na početnoj strani.
    for (const ns of ["PanelStats", "PanelHome"] as const) {
      const tsr = createTranslator({ locale: "sr", messages: sr, namespace: ns });
      const ten = createTranslator({ locale: "en", messages: en, namespace: ns });
      expect(tsr("serveMinutes", { minutes: 3.4 })).toBe("3,4 min");
      expect(ten("serveMinutes", { minutes: 3.4 })).toBe("3.4 min");
      expect(tsr("serveMinutes", { minutes: 5 })).toBe("5 min");
    }
  });
});
