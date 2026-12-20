import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { appendPage, cursorFilter, cursorOf, formatServedAt, historyCutoff, type HistoryOrder } from "@/lib/staff/history";

const h = vi.hoisted(() => ({ fetchPage: vi.fn(), capture: vi.fn(), role: vi.fn(), serverClient: vi.fn(() => ({})) }));
vi.mock("@sentry/nextjs", () => ({ captureException: h.capture }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => h.serverClient() }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: h.role }));
vi.mock("@/lib/staff/history-query", async (orig) => {
  const real = await orig<typeof import("@/lib/staff/history-query")>();
  return { ...real, fetchServedPage: h.fetchPage };
});

import { HistoryList } from "@/components/staff/history-list";
import { StaffHistory } from "@/components/staff/staff-history";

const mk = (id: string, served_at: string, over: Partial<HistoryOrder> = {}): HistoryOrder => ({
  id,
  venue_id: "v1",
  table_id: "t1",
  table_name: "Sto 4",
  daily_number: 12,
  status: "served",
  note: null,
  created_at: "2026-12-20T09:00:00Z",
  served_at,
  items: [{ id: `${id}-i`, name_snapshot: "Kafa", quantity: 2, price_snapshot: 1.5, note: "bez šećera" }],
  ...over,
});
const ui = (initial: Parameters<typeof HistoryList>[0]["initial"]) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <HistoryList venueId="v1" cutoff="2026-12-13T10:00:00.000Z" initial={initial} />
  </NextIntlClientProvider>
);

beforeEach(() => h.fetchPage.mockReset());
afterEach(cleanup);

describe("AS-137 logika istorije", () => {
  it("test_AS_137_cutoff_is_exactly_seven_days_before_now", () => {
    expect(historyCutoff(Date.parse("2026-12-20T10:00:00Z"))).toBe("2026-12-13T10:00:00.000Z");
  });
  it("test_AS_137_cursor_filter_keeps_microsecond_value_and_tiebreaks_by_id", () => {
    const f = cursorFilter({ served_at: "2026-12-20T10:00:00.123456+00:00", id: "abc" });
    expect(f).toBe('served_at.lt."2026-12-20T10:00:00.123456+00:00",and(served_at.eq."2026-12-20T10:00:00.123456+00:00",id.lt."abc")');
  });
  it("test_AS_137_append_page_skips_already_shown_orders", () => {
    const a = mk("a", "2026-12-20T10:00:00Z");
    const b = mk("b", "2026-12-20T09:00:00Z");
    const c = mk("c", "2026-12-20T08:00:00Z");
    expect(appendPage([a, b], [b, c]).map((o) => o.id)).toEqual(["a", "b", "c"]);
    expect(cursorOf(b)).toEqual({ served_at: "2026-12-20T09:00:00Z", id: "b" });
  });
  it("test_AS_137_served_time_is_shown_in_venue_timezone", () => {
    expect(formatServedAt("2026-12-20T13:05:00Z")).toBe("20.12.2026 14:05");
    expect(formatServedAt("2026-07-01T13:05:00Z")).toBe("01.07.2026 15:05");
    expect(formatServedAt("neispravno")).toBe("");
  });
});

describe("AS-137 prikaz istorije", () => {
  it("test_AS_137_lists_served_orders_with_number_table_time_items_notes_and_total", () => {
    render(ui({ orders: [mk("a", "2026-12-20T13:05:00Z", { note: "brzo" })], hasMore: false }));
    const card = screen.getByTestId("history-card");
    expect(within(card).getByTestId("history-number")).toHaveTextContent("#12");
    expect(within(card).getByTestId("history-table")).toHaveTextContent("Sto 4");
    expect(within(card).getByTestId("history-served-at")).toHaveTextContent("20.12.2026 14:05");
    expect(within(card).getByTestId("history-item")).toHaveTextContent("2× Kafa");
    expect(within(card).getByTestId("history-item-note")).toHaveTextContent("bez šećera");
    expect(within(card).getByTestId("history-note")).toHaveTextContent("brzo");
    expect(within(card).getByTestId("history-total")).toHaveTextContent("3,00 €");
    expect(screen.queryByTestId("history-more")).toBeNull();
  });
  it("test_AS_137_order_of_deleted_table_shows_saved_name_or_placeholder", () => {
    render(ui({ orders: [mk("a", "2026-12-20T13:05:00Z", { table_id: null, table_name: "Sto 9" }), mk("b", "2026-12-20T12:05:00Z", { table_id: null, table_name: null, note: null, items: [{ id: "x", name_snapshot: "Čaj", quantity: 1, price_snapshot: 1, note: null }] })], hasMore: false }));
    const names = screen.getAllByTestId("history-table").map((e) => e.textContent);
    expect(names).toEqual(["Sto 9", "Bez stola"]);
    expect(screen.getAllByTestId("history-item-note")).toHaveLength(1);
  });
  it("test_AS_137_empty_state_when_nothing_served_in_seven_days", () => {
    render(ui({ orders: [], hasMore: false }));
    expect(screen.getByTestId("history-empty")).toHaveTextContent("Nema posluženih");
    expect(screen.queryByTestId("history-list")).toBeNull();
  });
  it("test_AS_137_load_more_appends_next_page_after_cursor_without_duplicates_and_hides_button_at_end", async () => {
    const a = mk("a", "2026-12-20T13:00:00Z");
    const b = mk("b", "2026-12-20T12:00:00Z");
    const c = mk("c", "2026-12-20T11:00:00Z");
    h.fetchPage.mockResolvedValueOnce({ orders: [b, c], hasMore: false });
    render(ui({ orders: [a, b], hasMore: true }));
    fireEvent.click(screen.getByTestId("history-more"));
    await waitFor(() => expect(screen.getAllByTestId("history-card")).toHaveLength(3));
    expect(screen.getAllByTestId("history-card").map((e) => e.dataset.orderId)).toEqual(["a", "b", "c"]);
    expect(h.fetchPage).toHaveBeenCalledWith({}, "v1", { cutoff: "2026-12-13T10:00:00.000Z", cursor: { served_at: b.served_at, id: "b" } });
    expect(screen.queryByTestId("history-more")).toBeNull();
  });
  it("test_AS_137_failed_load_more_keeps_list_shows_message_and_allows_retry", async () => {
    const a = mk("a", "2026-12-20T13:00:00Z");
    h.fetchPage.mockRejectedValueOnce(new Error("net"));
    render(ui({ orders: [a], hasMore: true }));
    fireEvent.click(screen.getByTestId("history-more"));
    await waitFor(() => expect(screen.getByTestId("history-more-error")).toBeInTheDocument());
    expect(screen.getAllByTestId("history-card")).toHaveLength(1);
    expect(h.capture).toHaveBeenCalled();
    h.fetchPage.mockResolvedValueOnce({ orders: [mk("b", "2026-12-20T12:00:00Z")], hasMore: false });
    fireEvent.click(screen.getByTestId("history-more"));
    await waitFor(() => expect(screen.getAllByTestId("history-card")).toHaveLength(2));
    expect(screen.queryByTestId("history-more-error")).toBeNull();
  });
  it("test_AS_137_failed_first_load_shows_error_and_retry_loads_first_page", async () => {
    render(ui(null));
    expect(screen.getByTestId("history-error")).toBeInTheDocument();
    expect(screen.queryByTestId("history-empty")).toBeNull();
    h.fetchPage.mockResolvedValueOnce({ orders: [mk("a", "2026-12-20T13:00:00Z")], hasMore: false });
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    await waitFor(() => expect(screen.getAllByTestId("history-card")).toHaveLength(1));
    expect(h.fetchPage).toHaveBeenCalledWith({}, "v1", { cutoff: "2026-12-13T10:00:00.000Z", cursor: null });
    expect(screen.queryByTestId("history-error")).toBeNull();
  });
  it("test_AS_137_failed_retry_of_first_load_keeps_error", async () => {
    h.fetchPage.mockRejectedValueOnce(new Error("net"));
    render(ui(null));
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    await waitFor(() => expect(h.capture).toHaveBeenCalled());
    expect(screen.getByTestId("history-error")).toBeInTheDocument();
  });
});

describe("AS-137 server komponenta", () => {
  it("test_AS_137_forbidden_role_renders_nothing_and_reads_nothing", async () => {
    h.role.mockResolvedValue({ kind: "denied" });
    expect(await StaffHistory()).toBeNull();
    expect(h.fetchPage).not.toHaveBeenCalled();
  });
  it("test_AS_137_reads_only_own_venue_first_page_and_passes_it_down", async () => {
    h.role.mockResolvedValue({ kind: "allowed", venueId: "venue-A" });
    h.fetchPage.mockResolvedValue({ orders: [], hasMore: false });
    const el = await StaffHistory();
    expect(h.fetchPage).toHaveBeenCalledWith({}, "venue-A", expect.objectContaining({ cursor: null }));
    expect(el!.props).toMatchObject({ venueId: "venue-A", initial: { orders: [], hasMore: false } });
  });
  it("test_AS_137_read_failure_gives_null_initial_and_reports_to_sentry", async () => {
    h.role.mockResolvedValue({ kind: "allowed", venueId: "venue-A" });
    h.serverClient.mockImplementationOnce(() => {
      throw new Error("db");
    });
    const el = await StaffHistory();
    expect(el!.props.initial).toBeNull();
    expect(h.capture).toHaveBeenCalled();
  });
});

describe("AS-137 povratak na ekran istorije (ruter čuva stanje)", () => {
  const shell = (mode: "visible" | "hidden") => (
    <NextIntlClientProvider locale="sr" messages={sr}>
      <Activity mode={mode}>
        <HistoryList venueId="v1" cutoff="2026-12-13T10:00:00.000Z" initial={{ orders: [mk("old", "2026-12-20T10:00:00Z")], hasMore: false }} />
      </Activity>
    </NextIntlClientProvider>
  );
  it("test_AS_137_reshown_screen_reloads_first_page_so_freshly_served_order_is_visible", async () => {
    const { rerender } = render(shell("visible"));
    expect(screen.getAllByTestId("history-card")).toHaveLength(1);
    rerender(shell("hidden"));
    h.fetchPage.mockResolvedValueOnce({ orders: [mk("new", "2026-12-20T11:00:00Z"), mk("old", "2026-12-20T10:00:00Z")], hasMore: false });
    rerender(shell("visible"));
    await waitFor(() => expect(screen.getAllByTestId("history-card").map((e) => e.dataset.orderId)).toEqual(["new", "old"]));
    expect(h.fetchPage).toHaveBeenLastCalledWith({}, "v1", { cutoff: expect.not.stringMatching(/^2026-12-13T10:00:00.000Z$/), cursor: null });
  });
  it("test_AS_137_failed_reload_on_reshow_keeps_shown_list", async () => {
    const { rerender } = render(shell("visible"));
    rerender(shell("hidden"));
    h.fetchPage.mockRejectedValueOnce(new Error("net"));
    rerender(shell("visible"));
    await waitFor(() => expect(h.capture).toHaveBeenCalled());
    expect(screen.getAllByTestId("history-card")).toHaveLength(1);
    expect(screen.queryByTestId("history-error")).toBeNull();
  });
});
