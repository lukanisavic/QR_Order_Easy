import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { isStaffTabActive, OWNER_STAFF_BASE, STAFF_NAV, staffNav } from "@/lib/staff/nav";
import { toStaffOrder, type StaffOrder } from "@/lib/staff/orders";
import type { HistoryOrder } from "@/lib/staff/history";

const h = vi.hoisted(() => ({
  role: vi.fn(),
  path: vi.fn(() => "/panel/porudzbine"),
  orders: [] as unknown[],
  fetchActive: vi.fn(),
  fetchReq: vi.fn(),
  fetchPage: vi.fn(),
  fetchTables: vi.fn(),
  fetchMenu: vi.fn(),
  capture: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: h.capture }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ usePathname: () => h.path(), redirect: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: h.role }));
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchActive }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: h.fetchReq }));
vi.mock("@/lib/staff/history-query", () => ({ fetchServedPage: h.fetchPage }));
vi.mock("@/lib/staff/tables-query", () => ({ fetchOverviewTables: h.fetchTables }));
vi.mock("@/lib/staff/products-query", () => ({ fetchStaffMenu: h.fetchMenu }));
vi.mock("@/components/staff/staff-orders-provider", () => ({
  useStaffOrders: () => ({ orders: h.orders, requests: [], requestsReady: true, load: { kind: "ready" }, conn: "connected", reload: vi.fn() }),
  useStaffOrdersOptional: () => null,
  RealtimeMarker: () => null,
  StaffOrdersProvider: ({ children, venueId }: { children: React.ReactNode; venueId: string }) => <div data-testid="provider" data-venue={venueId}>{children}</div>,
  FALLBACK_POLL_MS: 30000,
}));
vi.mock("@/components/panel/language-switch", () => ({ PanelLanguageSwitch: () => <div data-testid="lang" /> }));
vi.mock("@/components/staff/service-request-card", () => ({ ServiceRequestList: () => null }));
vi.mock("@/components/staff/order-actions", () => ({ OrderActions: () => null, OrderAdvance: () => null }));
vi.mock("@/app/osoblje/actions", () => ({}));

import { ActiveOrders } from "@/components/staff/active-orders";
import { HistoryList } from "@/components/staff/history-list";
import { OrderBoard } from "@/components/staff/order-board";
import { StaffHistory } from "@/components/staff/staff-history";
import { StaffNav } from "@/components/staff/staff-nav";
import { StaffProducts } from "@/components/staff/staff-products";
import { StaffShell } from "@/components/staff/staff-shell";
import { StaffTables } from "@/components/staff/staff-tables";

const wrap = (ui: React.ReactNode, messages: Record<string, unknown> = sr, locale = "sr") => (
  <NextIntlClientProvider locale={locale} messages={messages}>{ui}</NextIntlClientProvider>
);
const order = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id, venue_id: "v1", table_id: "t1", table_name: "Sto 1", daily_number: 1, status: "accepted", note: null,
  created_at: "2026-12-20T09:00:00Z", items: [], ...over,
});
const hist = (id: string, over: Partial<HistoryOrder> = {}): HistoryOrder => ({ ...order(id, { status: "served" }), served_at: "2026-12-20T10:00:00Z", ...over });

beforeEach(() => {
  vi.clearAllMocks();
  h.orders = [];
  h.path.mockReturnValue("/panel/porudzbine");
  h.fetchActive.mockResolvedValue([]);
  h.fetchReq.mockResolvedValue([]);
  h.fetchPage.mockResolvedValue({ orders: [], hasMore: false });
  h.fetchTables.mockResolvedValue([]);
  h.fetchMenu.mockResolvedValue({ categories: [], products: [] });
});
afterEach(cleanup);

describe("AS-138 vlasnik ima sva četiri ekrana iz svog panela", () => {
  it("test_AS_138_owner_nav_has_four_tabs_under_panel_porudzbine", () => {
    expect(staffNav(OWNER_STAFF_BASE).map((n) => n.href)).toEqual([
      "/panel/porudzbine", "/panel/porudzbine/stolovi", "/panel/porudzbine/istorija", "/panel/porudzbine/proizvodi",
    ]);
    expect(STAFF_NAV.map((n) => n.href)).toEqual(["/osoblje", "/osoblje/stolovi", "/osoblje/istorija", "/osoblje/proizvodi"]);
  });
  it("test_AS_138_first_tab_is_active_only_on_exact_base_and_siblings_do_not_collide", () => {
    const b = OWNER_STAFF_BASE;
    expect(isStaffTabActive(b, "/panel/porudzbine", b)).toBe(true);
    expect(isStaffTabActive(b, "/panel/porudzbine/istorija", b)).toBe(false);
    expect(isStaffTabActive(`${b}/istorija`, "/panel/porudzbine/istorija/", b)).toBe(true);
    expect(isStaffTabActive(`${b}/stolovi`, "/panel/stolovi", b)).toBe(false);
  });
  it("test_AS_138_owner_tabs_link_inside_owner_panel_and_mark_current", () => {
    h.path.mockReturnValue("/panel/porudzbine/stolovi");
    render(wrap(<StaffNav base={OWNER_STAFF_BASE} showAccount={false} />));
    const links = within(screen.getByTestId("staff-nav")).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(staffNav(OWNER_STAFF_BASE).map((n) => n.href));
    expect(links.every((l) => !l.getAttribute("href")!.startsWith("/osoblje"))).toBe(true);
    expect(screen.getByRole("link", { name: "Stolovi" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByText("Moj nalog")).toBeNull();
  });
  it("test_AS_138_staff_tabs_default_still_point_to_osoblje_with_account_link", () => {
    h.path.mockReturnValue("/osoblje");
    render(wrap(<StaffNav />));
    expect(screen.getByRole("link", { name: "Aktivne" })).toHaveAttribute("href", "/osoblje");
    expect(screen.getByText("Moj nalog")).toBeInTheDocument();
  });
  it("test_AS_138_shell_for_owner_requires_panel_role_with_one_provider_and_no_duplicate_language_switch", async () => {
    h.role.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v1" });
    render(wrap(await StaffShell({ area: "panel", base: OWNER_STAFF_BASE, children: <p>x</p> })));
    expect(h.role).toHaveBeenCalledWith("panel");
    expect(screen.getAllByTestId("provider")).toHaveLength(1);
    expect(screen.getByTestId("provider")).toHaveAttribute("data-venue", "v1");
    expect(screen.queryByTestId("lang")).toBeNull();
    expect(h.fetchActive).toHaveBeenCalledWith(expect.anything(), "v1");
  });
  it("test_AS_138_shell_for_staff_keeps_language_switch_and_osoblje_role", async () => {
    h.role.mockResolvedValue({ kind: "allowed", role: "staff", venueId: "v1" });
    render(wrap(await StaffShell({ area: "osoblje", base: "/osoblje", children: <p>x</p> })));
    expect(h.role).toHaveBeenCalledWith("osoblje");
    expect(screen.getByTestId("lang")).toBeInTheDocument();
  });
  it("test_AS_138_shell_survives_failed_initial_loads_and_reports_to_sentry", async () => {
    h.role.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v1" });
    h.fetchActive.mockRejectedValue(new Error("x"));
    h.fetchReq.mockRejectedValue(new Error("y"));
    render(wrap(await StaffShell({ area: "panel", base: OWNER_STAFF_BASE, children: <p>sadrzaj</p> })));
    expect(screen.getByText("sadrzaj")).toBeInTheDocument();
    expect(h.capture).toHaveBeenCalledTimes(2);
  });
  it("test_AS_138_shell_without_allowed_access_renders_no_provider", async () => {
    h.role.mockResolvedValue({ kind: "disabled" });
    render(wrap(await StaffShell({ area: "panel", base: OWNER_STAFF_BASE, children: <p>x</p> })));
    expect(screen.queryByTestId("provider")).toBeNull();
  });
  it("test_AS_138_each_screen_checks_the_given_area_and_osoblje_by_default", async () => {
    h.role.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v1" });
    for (const C of [ActiveOrders, StaffTables, StaffHistory, StaffProducts]) {
      h.role.mockClear();
      await C({ area: "panel" });
      expect(h.role).toHaveBeenCalledWith("panel");
      h.role.mockClear();
      await C();
      expect(h.role).toHaveBeenCalledWith("osoblje");
    }
  });
  it("test_AS_138_screens_render_nothing_when_access_is_not_allowed", async () => {
    h.role.mockResolvedValue({ kind: "disabled" });
    for (const C of [ActiveOrders, StaffTables, StaffHistory, StaffProducts]) expect(await C({ area: "panel" })).toBeNull();
  });
  it("test_AS_138_owner_active_orders_use_the_same_board_with_who_enabled", async () => {
    h.role.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v1" });
    h.orders = [order("a", { accepted_by_name: "Ana" })];
    render(wrap(await ActiveOrders({ area: "panel" })));
    expect(screen.getByTestId("order-card")).toBeInTheDocument();
    expect(screen.getByTestId("order-accepted-by")).toHaveTextContent("Prihvatio: Ana");
  });
});

describe("AS-139 vlasnik vidi ko je prihvatio i ko je poslužio", () => {
  it("test_AS_139_staff_panel_active_cards_also_show_who_accepted", async () => {
    h.role.mockResolvedValue({ kind: "allowed", role: "staff", venueId: "v1" });
    h.orders = [order("a", { accepted_by_name: "Ana" })];
    render(wrap(await ActiveOrders()));
    expect(screen.getByTestId("order-accepted-by")).toHaveTextContent("Prihvatio: Ana");
  });
  it("test_AS_139_active_card_shows_snapshot_name_of_who_accepted", () => {
    h.orders = [order("a", { accepted_by_name: "Marko Marković" })];
    render(wrap(<OrderBoard showWho />));
    expect(screen.getByTestId("order-accepted-by")).toHaveTextContent("Prihvatio: Marko Marković");
  });
  it("test_AS_139_active_card_without_name_shows_clear_marker_not_blank", () => {
    h.orders = [order("a", { accepted_by_name: null }), order("b", { accepted_by_name: "  " })];
    render(wrap(<OrderBoard showWho />));
    for (const e of screen.getAllByTestId("order-accepted-by")) expect(e).toHaveTextContent("Prihvatio: nepoznato");
  });
  it("test_AS_139_pending_order_has_no_acceptor_line_yet", () => {
    h.orders = [order("a", { status: "pending" })];
    render(wrap(<OrderBoard showWho />));
    expect(screen.queryByTestId("order-accepted-by")).toBeNull();
  });
  it("test_AS_139_staff_view_does_not_show_who", () => {
    h.orders = [order("a", { accepted_by_name: "Ana" })];
    render(wrap(<OrderBoard />));
    expect(screen.queryByTestId("order-accepted-by")).toBeNull();
  });
  it("test_AS_139_history_shows_two_different_employees_accepted_and_served", () => {
    const page = { orders: [hist("o1", { accepted_by_name: "Ana", served_by_name: "Boris" })], hasMore: false };
    render(wrap(<HistoryList venueId="v1" cutoff="2026-12-13T10:00:00.000Z" initial={page} showWho />));
    expect(screen.getByTestId("history-accepted-by")).toHaveTextContent("Prihvatio: Ana");
    expect(screen.getByTestId("history-served-by")).toHaveTextContent("Poslužio: Boris");
  });
  it("test_AS_139_history_missing_names_show_marker_for_each_part", () => {
    const page = { orders: [hist("o1", { accepted_by_name: null, served_by_name: undefined })], hasMore: false };
    render(wrap(<HistoryList venueId="v1" cutoff="2026-12-13T10:00:00.000Z" initial={page} showWho />));
    expect(screen.getByTestId("history-accepted-by")).toHaveTextContent("Prihvatio: nepoznato");
    expect(screen.getByTestId("history-served-by")).toHaveTextContent("Poslužio: nepoznato");
  });
  it("test_AS_139_history_for_staff_hides_who", () => {
    const page = { orders: [hist("o1", { accepted_by_name: "Ana", served_by_name: "Boris" })], hasMore: false };
    render(wrap(<HistoryList venueId="v1" cutoff="2026-12-13T10:00:00.000Z" initial={page} />));
    expect(screen.queryByTestId("history-who")).toBeNull();
  });
  it("test_AS_139_english_labels_exist", () => {
    const page = { orders: [hist("o1", { accepted_by_name: "Ana", served_by_name: "Boris" })], hasMore: false };
    render(wrap(<HistoryList venueId="v1" cutoff="2026-12-13T10:00:00.000Z" initial={page} showWho />, en, "en"));
    expect(screen.getByTestId("history-served-by")).toHaveTextContent("Served by: Boris");
  });
  it("test_AS_139_mapper_keeps_accepted_by_name_only_when_column_was_read", () => {
    const base = { ...order("a"), order_items: [] };
    expect(toStaffOrder({ ...base, accepted_by_name: "Ana" }).accepted_by_name).toBe("Ana");
    expect("accepted_by_name" in toStaffOrder(base)).toBe(false);
  });
});
