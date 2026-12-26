/**
 * F218: panel osoblja u odobrenom izgledu (AS-207, AS-192 za osoblje) i ponašanje koje izgled ne smije promijeniti
 * (AS-122 do AS-129, AS-190): nova porudžbina, kartica, vrijeme, zvuk, prihvatanje. Prava veza i pretplata su zamijenjene.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { AMOUNT_RE } from "../helpers/amount-regex";
import type { StaffOrder } from "@/lib/staff/orders";
import type { StaffRequest } from "@/lib/staff/requests";

type Handlers = { onChange: (id: string) => void; onState: (s: "connected" | "disconnected") => void };
const h = vi.hoisted(() => ({
  path: "/osoblje",
  handlers: null as unknown,
  byId: vi.fn(),
  play: vi.fn(() => true),
  activate: vi.fn(async () => true),
  setVolume: vi.fn(),
  setMuted: vi.fn(),
  active: true,
  accept: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("next/navigation", () => ({ usePathname: () => h.path, useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: h.accept, rejectOrderAction: vi.fn(), advanceOrderAction: vi.fn(), resolveRequestAction: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    realtime: { setAuth: async () => {} },
  }),
}));
vi.mock("@/lib/realtime/orders-channel", async (orig) => ({
  ...(await orig<typeof import("@/lib/realtime/orders-channel")>()),
  subscribeToVenueOrders: (_c: unknown, _v: string, handlers: Handlers) => {
    h.handlers = handlers;
    return { unsubscribe: () => {} };
  },
}));
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: vi.fn(async () => []), fetchOrderById: h.byId }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: vi.fn(async () => []), fetchRequestById: vi.fn() }));
vi.mock("@/lib/sound/engine", async (orig) => ({
  ...(await orig<typeof import("@/lib/sound/engine")>()),
  createBrowserSoundEngine: () => ({ isActive: () => h.active, activate: h.activate, play: h.play, subscribe: () => () => {}, setVolume: h.setVolume, setMuted: h.setMuted, preview: () => true, dispose: () => {} }),
}));

import { OrderBoard } from "@/components/staff/order-board";
import { SoundControl } from "@/components/staff/sound-control";
import { StaffFrame } from "@/components/staff/staff-frame";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const at = (minAgo: number) => new Date(Date.now() - minAgo * 60_000).toISOString();
const mk = (id: string, status: StaffOrder["status"], over: Partial<StaffOrder> = {}): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 4",
  daily_number: 23,
  status,
  note: null,
  created_at: at(2),
  items: [{ id: `${id}-i`, name_snapshot: "Espresso", quantity: 2, price_snapshot: 2.75, note: null }],
  ...over,
});
const req = (id: string, kind: StaffRequest["kind"]): StaffRequest => ({ id, venue_id: "v1", table_id: null, table_name: "Sto 6", kind, created_at: at(3), resolved_at: null });

const mount = (orders: StaffOrder[] = [], requests: StaffRequest[] = []) =>
  render(
    <NextIntlClientProvider locale="sr-Latn" messages={sr}>
      <StaffOrdersProvider venueId="v1" initialOrders={orders} initialRequests={requests}>
        <StaffFrame identity={{ username: "konobar.a", venueName: "Lokal A" }}>
          <SoundControl floating />
          <OrderBoard showWho />
        </StaffFrame>
      </StaffOrdersProvider>
    </NextIntlClientProvider>,
  );
const column = (k: "pending" | "preparing" | "ready") => screen.getByTestId(`order-column-${k}`);

beforeEach(() => {
  h.path = "/osoblje";
  h.active = true;
  h.play.mockClear();
  h.activate.mockClear();
  h.accept.mockReset();
  h.byId.mockReset();
  localStorage.clear();
});
afterEach(cleanup);

describe("F218 okvir panela osoblja", () => {
  it("test_AS_207_light_theme_covers_page_and_portals_only_while_staff_screen_is_shown", () => {
    const view = mount();
    expect(screen.getByTestId("staff-frame").className).toContain("theme-brand");
    expect(document.body.classList.contains("theme-brand")).toBe(true); // dijalozi i Toaster idu u body
    view.unmount();
    expect(document.body.classList.contains("theme-brand")).toBe(false);
  });

  it("test_AS_207_one_navigation_is_a_bottom_bar_on_phones_and_a_navy_sidebar_from_md", () => {
    mount();
    const nav = screen.getByRole("navigation", { name: "Navigacija osoblja" });
    expect(nav.className).toMatch(/\bfixed\b.*\bbottom-0\b/);
    expect(nav.className).toContain("md:static");
    expect(nav.closest("aside")!.className).toContain("md:bg-sidebar");
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/osoblje", "/osoblje/stolovi", "/osoblje/istorija", "/osoblje/proizvodi", "/nalog"]);
    expect(within(nav).getByRole("link", { name: "Aktivne" }).className).toContain("md:bg-sidebar-primary"); // narandžasta aktivna stavka
    expect(screen.getByTestId("staff-identity")).toHaveTextContent("konobar.aLokal A");
  });

  it("test_AS_207_account_page_marks_account_as_the_active_item", () => {
    h.path = "/nalog";
    mount();
    expect(screen.getByRole("link", { name: "Moj nalog" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Aktivne" })).not.toHaveAttribute("aria-current");
  });

  it("test_AS_192_staff_frame_shows_exactly_one_svg_logo_on_navy", () => {
    mount();
    expect(screen.getAllByTestId("logo")).toHaveLength(1);
    expect(screen.getByTestId("logo")).toHaveAttribute("data-variant", "dark");
    expect(within(screen.getByTestId("panel-header")).getByRole("img", { name: "QR Order Easy" }).tagName.toLowerCase()).toBe("svg");
  });

  it("test_AS_207_static_check_staff_components_use_theme_tokens_so_owner_dark_pages_stay_readable", () => {
    const dir = path.resolve(import.meta.dirname, "../../src/components/staff");
    for (const f of readdirSync(dir)) {
      const src = readFileSync(path.join(dir, f), "utf8");
      expect(src, f).not.toMatch(/(bg|text|border)-(white|black|amber|orange|gray|slate|zinc)\b|(bg|text|border)-\[#/);
    }
  });
});

describe("F218 porudžbine u novom izgledu", () => {
  it("test_AS_122_AS_125_new_order_appears_in_pending_column_with_count_and_sound", async () => {
    mount();
    expect(screen.getByTestId("staff-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("active-count")).toBeNull();
    h.byId.mockResolvedValue(mk("o-new", "pending", { created_at: at(0) }));
    await waitFor(() => expect(h.handlers).not.toBeNull());
    await act(async () => (h.handlers as Handlers).onChange("o-new"));
    await waitFor(() => expect(within(column("pending")).getByTestId("order-table")).toHaveTextContent("Sto 4"));
    expect(screen.getByTestId("active-count")).toHaveTextContent("1");
    expect(screen.getByRole("link", { name: "Aktivne" })).toHaveAccessibleDescription("1 aktivna porudžbina");
    await waitFor(() => expect(h.play).toHaveBeenCalled());
  });

  it("test_AS_123_AS_124_cards_sit_in_status_columns_with_table_items_notes_total_and_age", async () => {
    mount([
      mk("a", "pending", { note: "bez šećera" }),
      mk("b", "accepted", { table_name: "Sto 7" }),
      mk("c", "preparing", { table_name: "Sto 8" }),
      mk("d", "ready", { table_name: "Sto 2" }),
    ]);
    const card = within(column("pending")).getByTestId("order-card");
    expect(card).toHaveTextContent("Sto 4");
    expect(card).toHaveTextContent("2× Espresso");
    expect(card).toHaveTextContent("Napomena: bez šećera");
    expect(card).toHaveTextContent("5,50");
    expect(card).toHaveTextContent("#23");
    await waitFor(() => expect(within(card).getByTestId("order-time-ago")).toHaveTextContent("prije 2 minuta"));
    expect(within(column("preparing")).getAllByTestId("order-table").map((e) => e.textContent)).toEqual(["Sto 7", "Sto 8"]);
    expect(within(column("ready")).getByTestId("order-advance")).toHaveTextContent("Posluženo");
    expect(column("pending")).toHaveTextContent("Na čekanju 1");
    expect(column("preparing")).toHaveTextContent("U pripremi 2");
  });

  it("test_AS_129_accept_on_the_card_moves_it_to_preparing_with_the_name", async () => {
    h.accept.mockResolvedValue({ ok: true, order: mk("a", "accepted", { accepted_by_name: "Ana" }) });
    mount([mk("a", "pending")]);
    fireEvent.click(screen.getByRole("button", { name: "Prihvati" }));
    await waitFor(() => expect(within(column("preparing")).getByTestId("order-accepted-by")).toHaveTextContent("Prihvatio: Ana"));
    expect(h.accept).toHaveBeenCalledWith("a");
    expect(within(column("pending")).queryByTestId("order-card")).toBeNull();
  });

  it("test_AS_190_payment_request_cards_show_table_and_method_without_any_amount", () => {
    mount([], [req("r1", "pay_card"), req("r2", "pay_cash")]);
    const cards = screen.getAllByTestId("service-request-card");
    expect(cards.map((c) => c.querySelector('[data-testid="request-kind"]')!.textContent)).toEqual(["Plaćanje karticom", "Plaćanje gotovinom"]);
    for (const c of cards) {
      expect(c).toHaveTextContent("Sto 6");
      expect(c.textContent).not.toMatch(AMOUNT_RE);
    }
  });
});

describe("F218 kontrola zvuka u novom izgledu", () => {
  it("test_AS_128_inactive_sound_is_a_highlighted_bar_with_a_button_that_activates_it", async () => {
    h.active = false;
    mount();
    const bar = screen.getByTestId("sound-status");
    expect(bar).toHaveAttribute("data-sound", "off");
    expect(bar).toHaveTextContent("Zvuk nije aktivan");
    expect(bar.className).toContain("border-primary");
    fireEvent.click(within(bar).getByRole("button", { name: "Uključi zvuk" }));
    await waitFor(() => expect(h.activate).toHaveBeenCalled());
  });

  it("test_AS_126_AS_127_mute_and_volume_stay_available_and_are_remembered", async () => {
    mount();
    fireEvent.change(screen.getByTestId("sound-volume"), { target: { value: "35" } });
    expect(screen.getByTestId("sound-volume")).toHaveValue("35");
    fireEvent.click(screen.getByRole("button", { name: "Isključi zvuk" }));
    expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "muted");
    expect(screen.getByTestId("sound-status")).toHaveTextContent("Zvuk je isključen");
    cleanup();
    mount();
    await waitFor(() => expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "muted"));
    fireEvent.click(screen.getByRole("button", { name: "Uključi zvuk" }));
    await waitFor(() => expect(screen.getByTestId("sound-volume")).toHaveValue("35"));
  });
});
