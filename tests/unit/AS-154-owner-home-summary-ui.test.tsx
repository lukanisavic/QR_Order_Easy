// F071: početna strana vlasnika (sažetak) — server komponenta i loader (stanja: uspjeh, prazno, greška, tuđi lokal).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  load: vi.fn(),
  stats: vi.fn(),
  eqs: [] as Array<[string, unknown]>,
  ins: [] as unknown[],
  active: { count: 3, error: null } as { count: number | null; error: unknown },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string, v?: Record<string, unknown>) => {
    const s = (sr.PanelHome as unknown as Record<string, string>)[k] ?? k;
    return v ? s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v[n])) : s;
  },
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/panel/home-summary", async (orig) => ({ ...(await orig<object>()), loadHomeSummary: (...a: unknown[]) => m.load(...a) }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.stats(...a) }));
import { HomeSummary } from "@/components/panel/home-summary";

afterEach(() => { cleanup(); m.load.mockReset(); m.stats.mockReset(); m.access = { kind: "allowed", role: "owner", venueId: "v1" }; });

describe("F071 početna strana vlasnika", () => {
  it("test_AS_154_shows_today_active_and_average_serve_time", async () => {
    m.load.mockResolvedValue({ ok: true, data: { today: 7, active: 3, serveMinutes: 5.5 } });
    render(await HomeSummary());
    expect(screen.getByTestId("home-today").textContent).toContain("7");
    expect(screen.getByTestId("home-active").textContent).toContain("3");
    expect(screen.getByTestId("home-serve").textContent).toContain("5.5 min");
    expect(screen.getByTestId("home-link-orders").getAttribute("href")).toBe("/panel/porudzbine");
    expect(screen.getByTestId("home-link-menu").getAttribute("href")).toBe("/panel/proizvodi");
    expect(m.load.mock.calls[0][1]).toBe("v1");
  });
  it("test_AS_154_empty_state_shows_dash_and_hint", async () => {
    m.load.mockResolvedValue({ ok: true, data: { today: 0, active: 0, serveMinutes: null } });
    render(await HomeSummary());
    expect(screen.getByTestId("home-serve").textContent).toContain("—");
    expect(screen.getByTestId("home-empty")).toBeInTheDocument();
  });
  it("test_AS_154_error_state_shows_alert", async () => {
    m.load.mockResolvedValue({ ok: false });
    render(await HomeSummary());
    expect(screen.getByRole("alert")).toHaveTextContent("Sažetak nije moguće učitati");
  });
  it("test_AS_154_renders_nothing_without_allowed_venue_access", async () => {
    m.access = { kind: "denied" };
    expect(await HomeSummary()).toBeNull();
    expect(m.load).not.toHaveBeenCalled();
  });
});

describe("F071 loadHomeSummary", () => {
  const client = () => ({
    from: (t: string) => ({
      select: () => ({ eq: (c: string, v: unknown) => { m.eqs.push([`${t}.${c}`, v]); return { in: async (_c: string, s: unknown) => { m.ins.push(s); return m.active; } }; } }),
    }),
  });
  it("test_AS_154_loader_uses_stats_for_today_and_counts_active_orders_of_this_venue_only", async () => {
    const real = await vi.importActual<typeof import("@/lib/panel/home-summary")>("@/lib/panel/home-summary");
    m.stats.mockResolvedValue({ ok: true, data: { counts: { today: 4, week: 9, month: 20 }, serveMinutes: { today: 6, week: 1, month: 2 }, best: [], chart: [] } });
    m.active = { count: 3, error: null };
    const r = await real.loadHomeSummary(client() as never, "vX", "2026-10-20");
    expect(r).toEqual({ ok: true, data: { today: 4, active: 3, serveMinutes: 6 } });
    expect(m.eqs).toContainEqual(["orders.venue_id", "vX"]);
    expect(m.ins[0]).toEqual(["pending", "accepted", "preparing", "ready"]);
  });
  it("test_AS_154_loader_fails_when_stats_or_active_query_fails_or_throws", async () => {
    const real = await vi.importActual<typeof import("@/lib/panel/home-summary")>("@/lib/panel/home-summary");
    m.stats.mockResolvedValue({ ok: false });
    expect(await real.loadHomeSummary(client() as never, "v", "2026-10-20")).toEqual({ ok: false });
    m.stats.mockResolvedValue({ ok: true, data: { counts: { today: 1, week: 1, month: 1 }, serveMinutes: { today: null, week: null, month: null }, best: [], chart: [] } });
    m.active = { count: null, error: { message: "x" } };
    expect(await real.loadHomeSummary(client() as never, "v", "2026-10-20")).toEqual({ ok: false });
    m.stats.mockRejectedValue(new Error("net"));
    expect(await real.loadHomeSummary(client() as never, "v", "2026-10-20")).toEqual({ ok: false });
    m.stats.mockResolvedValue({ ok: true, data: { counts: { today: 1, week: 1, month: 1 }, serveMinutes: { today: null, week: null, month: null }, best: [], chart: [] } });
    m.active = { count: null, error: null };
    expect(await real.loadHomeSummary(client() as never, "v", "2026-10-20")).toMatchObject({ ok: true, data: { active: 0 } });
  });
});
