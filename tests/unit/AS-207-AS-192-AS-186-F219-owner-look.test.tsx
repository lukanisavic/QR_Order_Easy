/**
 * F219: panel vlasnika u odobrenom izgledu (AS-207, AS-192 za vlasnika) i izbor perioda najprodavanijih (AS-186).
 * Veza sa bazom je zamijenjena; provjerava se ono što vlasnik vidi i radi.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  path: "/panel",
  count: { count: 0 as number | null, error: null as unknown },
  daily: { data: [] as Array<{ day: string; orders_count: number }> | null, error: null as unknown },
  products: { ok: true, data: [] as Array<{ start: string; productName: string; quantity: number }> } as unknown,
  venue: { data: { name: "Kafe Proba" } as { name: string } | null },
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  eqs: [] as Array<[string, string, unknown]>,
  stats: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => m.path, useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => {
    const { createTranslator } = await import("next-intl");
    return createTranslator({ locale: "sr-Latn", messages: sr as never, namespace: ns as never });
  },
}));
vi.mock("@/i18n/actions", () => ({ setLocale: vi.fn() }));
vi.mock("@/lib/staff/identity", () => ({ fetchStaffIdentity: async () => ({ username: "gazda", venueName: "Kafe Proba" }) }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
const client = () => ({
  from: (t: string) => {
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (m.eqs.push([t, c, v]), q),
      gte: () => q,
      lte: async () => m.daily,
      in: async () => m.count,
      maybeSingle: async () => m.venue,
    };
    return q;
  },
});
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => client() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => client() }));
vi.mock("@/lib/stats/fetch", () => ({ fetchProductStats: async () => m.products }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.stats(...a) }));

import { HomeTitle } from "@/components/panel/home-title";
import { OwnerFrame } from "@/components/panel/owner-frame";
import { OwnerStatsSection } from "@/components/panel/owner-stats-section";
import { ACTIVE_COUNT_EVENT } from "@/components/panel/use-active-order-count";
import { HomeWeek } from "@/components/panel/week-chart";
import { StaffNav } from "@/components/staff/staff-nav";
import { fetchActiveOrderCount } from "@/lib/panel/active-count";
import { loadHomeWeek } from "@/lib/panel/home-week";

const wrap = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale="sr-Latn" messages={sr}>
    {ui}
  </NextIntlClientProvider>
);
const mount = async (venueId?: string) => render(wrap(await OwnerFrame({ venueId, children: <p>sadrzaj</p> })));
const NINE = ["Početna", "Porudžbine", "Stolovi i QR", "Kategorije", "Proizvodi", "Zaposleni", "Statistika", "Podešavanja", "Moj nalog"];

beforeEach(() => {
  m.path = "/panel";
  m.count = { count: 0, error: null };
  m.daily = { data: [], error: null };
  m.products = { ok: true, data: [] };
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.eqs.length = 0;
  m.stats.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("F219 okvir panela vlasnika", () => {
  it("test_AS_207_light_theme_navy_sidebar_nine_items_and_orange_active_item", async () => {
    m.path = "/panel/stolovi";
    const view = await mount();
    expect(screen.getByTestId("owner-frame").className).toContain("theme-brand");
    expect(document.body.classList.contains("theme-brand")).toBe(true); // dijalozi i obavijesti
    expect(screen.getByTestId("panel-sidebar").className).toContain("bg-sidebar");
    const nav = screen.getByRole("navigation", { name: "Navigacija panela", hidden: true });
    const links = within(nav).getAllByRole("link", { hidden: true });
    expect(links.map((l) => l.textContent)).toEqual(NINE);
    const active = links.filter((l) => l.getAttribute("aria-current") === "page");
    expect(active.map((l) => l.textContent)).toEqual(["Stolovi i QR"]);
    expect(active[0].className).toContain("bg-sidebar-primary");
    for (const l of links) expect(l.className).toContain("min-h-12");
    view.unmount();
    expect(document.body.classList.contains("theme-brand")).toBe(false);
  });

  it("test_AS_192_owner_frame_shows_exactly_one_svg_logo_on_navy_with_identity", async () => {
    await mount();
    expect(screen.getAllByTestId("logo")).toHaveLength(1);
    const header = screen.getByTestId("panel-header");
    expect(within(header).getByRole("img", { name: "QR Order Easy" }).tagName.toLowerCase()).toBe("svg");
    expect(within(header).getByTestId("logo")).toHaveAttribute("data-variant", "dark");
    expect(screen.getByTestId("panel-identity")).toHaveTextContent("gazdaKafe Proba");
  });

  it("test_AS_207_phone_menu_traps_focus_closes_on_escape_and_returns_focus", async () => {
    await mount();
    const button = screen.getByRole("button", { name: "Meni" });
    expect(button.className).toContain("min-h-11");
    button.focus();
    fireEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "Navigacija panela" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");
    const focusable = [...dialog.querySelectorAll<HTMLElement>("a[href], button")];
    const last = focusable[focusable.length - 1];
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(focusable[0]);
    fireEvent.keyDown(focusable[0], { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("panel-nav")).toHaveAttribute("data-open", "false");
    expect(document.activeElement).toBe(button);
    expect(document.body.style.overflow).toBe("");
  });

  it("test_AS_207_orders_badge_shows_active_count_and_follows_the_orders_screen", async () => {
    m.count = { count: 3, error: null };
    await mount("v1");
    const orders = screen.getByRole("link", { name: "Porudžbine", hidden: true });
    expect(within(orders).getByTestId("panel-active-count")).toHaveTextContent("3");
    expect(orders).toHaveAccessibleDescription("3 aktivne porudžbine");
    expect(m.eqs).toContainEqual(["orders", "venue_id", "v1"]);
    await waitFor(() => expect(m.eqs.length).toBeGreaterThan(1));
    act(() => void window.dispatchEvent(new CustomEvent(ACTIVE_COUNT_EVENT, { detail: 5 })));
    expect(within(orders).getByTestId("panel-active-count")).toHaveTextContent("5");
    act(() => void window.dispatchEvent(new CustomEvent(ACTIVE_COUNT_EVENT, { detail: 0 })));
    expect(within(orders).queryByTestId("panel-active-count")).toBeNull();
  });

  it("test_AS_207_orders_badge_is_refreshed_every_30_seconds_and_failure_keeps_last_number", async () => {
    vi.useFakeTimers();
    m.count = { count: 2, error: null };
    await mount("v1");
    m.count = { count: 4, error: null };
    await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));
    expect(screen.getAllByTestId("panel-active-count")[0]).toHaveTextContent("4");
    m.count = { count: null, error: { message: "mreža" } };
    await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));
    expect(screen.getAllByTestId("panel-active-count")[0]).toHaveTextContent("4");
    expect(await fetchActiveOrderCount("v1")).toBe(0); // greška na serveru ne ruši panel
  });

  it("test_AS_207_owner_orders_screens_have_a_title_and_report_count_only_from_the_owner_base", () => {
    m.path = "/panel/porudzbine";
    render(wrap(<StaffNav base="/panel/porudzbine" showAccount={false} />));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Porudžbine");
    for (const l of screen.getAllByRole("link")) expect(l.className).toContain("min-h-11");
  });

  it("test_AS_207_static_check_owner_components_use_theme_tokens_so_admin_dark_pages_stay_readable", () => {
    const dir = path.resolve(import.meta.dirname, "../../src/components/panel");
    for (const f of readdirSync(dir)) {
      // bijela podloga QR koda je namjerna (čitljivost koda)
      const src = readFileSync(path.join(dir, f), "utf8").replace("bg-white p-2", "");
      expect(src, f).not.toMatch(/(bg|text|border)-(white|black|amber|orange|green|gray|slate|zinc)\b|(bg|text|border)-\[#/);
    }
  });
});

describe("F219 početna vlasnika", () => {
  const wednesday = () => vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T11:00:00Z") });

  it("test_AS_207_home_title_is_the_venue_name_and_falls_back_to_panel_title", async () => {
    render(await HomeTitle());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Kafe Proba");
    cleanup();
    m.venue = { data: null };
    render(await HomeTitle());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Panel lokala");
    m.venue = { data: { name: "Kafe Proba" } };
  });

  it("test_AS_207_week_chart_has_readable_labels_and_today_is_not_marked_by_colour_only", async () => {
    wednesday();
    m.daily = { data: [{ day: "2026-12-21", orders_count: 4 }, { day: "2026-12-23", orders_count: 9 }], error: null };
    m.products = { ok: true, data: [{ start: "2026-12-01", productName: "Espresso", quantity: 41 }] };
    render(await HomeWeek());
    const days = screen.getAllByTestId("home-week-day");
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent("Pon: 4 porudžbine");
    expect(days[1]).toHaveTextContent("Uto: 0 porudžbina");
    expect(days[2]).toHaveTextContent("Sri (danas): 9 porudžbina");
    expect(within(days[2]).getByText("danas")).toBeInTheDocument();
    expect(days[3].textContent).toBe("Čet"); // budući dan: bez broja
    expect(screen.getByTestId("home-best-list")).toHaveTextContent("Espresso41 kom");
    expect(m.eqs).toContainEqual(["daily_venue_stats", "venue_id", "v1"]);
  });

  it("test_AS_207_home_charts_have_empty_and_error_states", async () => {
    render(await HomeWeek());
    expect(screen.getByTestId("home-week-empty")).toHaveTextContent("Ove sedmice još nema porudžbina.");
    expect(screen.getByTestId("home-best-empty")).toHaveTextContent("Danas još nema prodatih proizvoda.");
    cleanup();
    m.daily = { data: null, error: { code: "42501" } };
    render(await HomeWeek());
    expect(screen.getByRole("alert")).toHaveTextContent("Pregled sedmice nije moguće učitati");
    m.access = { kind: "denied" };
    expect(await HomeWeek()).toBeNull();
  });

  it("test_AS_207_week_loader_fails_when_products_fail_or_query_throws", async () => {
    m.products = { ok: false };
    expect(await loadHomeWeek(client() as never, "v1", "2026-12-23")).toEqual({ ok: false });
    const broken = { from: () => { throw new Error("mreža"); } };
    expect(await loadHomeWeek(broken as never, "v1", "2026-12-23")).toEqual({ ok: false });
  });
});

describe("F219 izbor perioda najprodavanijih", () => {
  it("test_AS_186_owner_chooses_among_four_periods_with_44px_targets_and_selected_one_marked", async () => {
    m.stats.mockResolvedValue({
      ok: true,
      data: { counts: { today: 1, week: 1, month: 1 }, serveMinutes: { today: null, week: null, month: null }, best: [], chart: [{ start: "2026-12-14", orders: 2 }, { start: "2026-12-21", orders: 4 }] },
    });
    render(await OwnerStatsSection({ period: "month" }));
    const nav = screen.getByRole("navigation", { name: "Period" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Danas", "Posljednjih 7 dana", "Ovaj mjesec", "Prošli mjesec"]);
    for (const l of links) expect(l.className).toContain("min-h-11");
    expect(links.filter((l) => l.getAttribute("aria-current") === "true").map((l) => l.textContent)).toEqual(["Ovaj mjesec"]);
    expect(links[2].className).toContain("bg-primary");
    expect(m.stats.mock.calls[0][3]).toBe("month");
    // grafik: visina stuba prati broj, a tekući period je objašnjen i riječima
    expect(screen.getAllByTestId("stats-bar").map((b) => b.style.getPropertyValue("--share"))).toEqual(["50%", "100%"]);
    expect(screen.getByText("tekući period (narandžasto)")).toBeInTheDocument();
  });
});
