// F084: stranica kontakt poruka (superadmin). Stanja: lista najnovije prvo, prazno, greška, stranice, zabrana; akcije sa potvrdom brisanja.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

const m = vi.hoisted(() => ({ role: vi.fn(), capture: vi.fn(), range: vi.fn(), order: vi.fn(), select: vi.fn(), toast: { success: vi.fn(), error: vi.fn() }, action: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "sr",
  getTranslations: async (ns: string) => {
    const dict = (sr as unknown as Record<string, Record<string, string>>)[ns];
    return (k: string, v?: Record<string, number>) => (dict[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => String(v?.[n]));
  },
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: m.role }));
vi.mock("@/app/admin/poruke/actions", () => ({ changeContactMessageAction: m.action }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({ select: m.select }),
  }),
}));
import { ContactMessagesSection, ContactMessagesSkeleton } from "@/components/admin/contact-messages-section";
import { ContactMessageActions } from "@/components/admin/contact-message-actions";

const row = (i: number, over: Record<string, unknown> = {}) => ({
  id: `id-${i}`, name: `Ime ${i}`, venue_name: `Lokal ${i}`, email: `a${i}@example.invalid`, phone: null, message: `Poruka broj ${i}`,
  created_at: `2026-12-2${i}T10:00:00Z`, read_at: null, ...over,
});
const wrap = (node: React.ReactNode, messages: object = sr) => render(<NextIntlClientProvider locale="sr" messages={messages}>{node}</NextIntlClientProvider>);
const show = async (page = 1) => wrap(await ContactMessagesSection({ page }));

beforeEach(() => {
  vi.clearAllMocks();
  m.role.mockResolvedValue({ kind: "superadmin" });
  // select -> order -> order -> range (lanac)
  m.range.mockResolvedValue({ data: [row(3), row(2, { read_at: "2026-12-22T11:00:00Z", email: null, phone: "+38267123456" }), row(1)], error: null, count: 3 });
  m.order.mockReturnValue({ order: m.order, range: m.range });
  m.select.mockReturnValue({ order: m.order });
});
afterEach(cleanup);

describe("F084 lista kontakt poruka", () => {
  it("test_AS_055_superadmin_sees_received_messages_newest_first_with_read_mark", async () => {
    await show();
    const items = screen.getAllByTestId("message-item");
    expect(items).toHaveLength(3);
    expect(screen.getAllByTestId("message-name").map((e) => e.textContent)).toEqual(["Ime 3", "Ime 2", "Ime 1"]);
    expect(screen.getAllByTestId("message-body")[0].textContent).toBe("Poruka broj 3");
    expect(items[0].getAttribute("data-read")).toBe("false");
    expect(items[1].getAttribute("data-read")).toBe("true");
    expect(screen.getAllByTestId("message-venue").map((e) => e.textContent)).toEqual(["Lokal 3", "Lokal 2", "Lokal 1"]);
    expect(screen.getAllByTestId("message-contact")[1].textContent).toBe("+38267123456");
    // nova ide prije pročitane i označena je
    expect(screen.getAllByTestId("message-unread")).toHaveLength(2);
    // upit traži najnovije prvo
    expect(m.order.mock.calls[0]).toEqual(["created_at", { ascending: false }]);
    expect(m.select.mock.calls[0][1]).toEqual({ count: "exact" });
  });

  it("test_AS_055_requests_only_its_page_range_so_nothing_is_truncated_at_1000", async () => {
    m.range.mockResolvedValue({ data: [row(1)], error: null, count: 2500 });
    await show(60);
    expect(m.range).toHaveBeenCalledWith(1180, 1199);
    expect(screen.getByTestId("messages-pagination").textContent).toContain("Stranica 60 od 125");
    const hrefs = Array.from(screen.getByTestId("messages-pagination").querySelectorAll("a")).map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["/admin/poruke?page=59", "/admin/poruke?page=61"]);
  });

  it("test_AS_055_empty_state_shows_message", async () => {
    m.range.mockResolvedValue({ data: [], error: null, count: 0 });
    await show();
    expect(screen.getByTestId("messages-empty").textContent).toBe(sr.AdminMessages.empty);
  });

  it("test_AS_055_failure_query_error_shows_alert_and_reports_to_sentry", async () => {
    m.range.mockResolvedValue({ data: null, error: { message: "net" }, count: null });
    await show();
    expect(screen.getByRole("alert").textContent).toBe(sr.AdminMessages.error);
    expect(m.capture).toHaveBeenCalled();
  });

  it("test_AS_055_failure_non_superadmin_is_rejected_before_any_query", async () => {
    m.role.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(ContactMessagesSection({ page: 1 })).rejects.toThrow("NEXT_REDIRECT");
    expect(m.select).not.toHaveBeenCalled();
  });

  it("test_AS_055_skeleton_renders_and_en_has_same_keys_as_sr", () => {
    render(<ContactMessagesSkeleton />);
    expect(screen.getByTestId("messages-skeleton")).toBeTruthy();
    expect(Object.keys(en.AdminMessages).sort()).toEqual(Object.keys(sr.AdminMessages).sort());
    expect(Object.keys(en.AdminMessages.errors).sort()).toEqual(Object.keys(sr.AdminMessages.errors).sort());
  });
});

describe("F084 akcije nad porukom", () => {
  const setup = (change: (i: { id: string; action: "markRead" | "markUnread" | "delete" }) => Promise<{ ok: true } | { ok: false; error: "invalidInput" | "forbidden" | "notFound" | "generic" }>, isRead = false) =>
    wrap(<ContactMessageActions id="id-1" isRead={isRead} change={change} />);

  it("test_AS_055_mark_read_calls_action_and_shows_success_toast", async () => {
    const change = vi.fn().mockResolvedValue({ ok: true });
    setup(change);
    fireEvent.click(screen.getByRole("button", { name: "Označi pročitano" }));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith(sr.AdminMessages.updated));
    expect(change).toHaveBeenCalledWith({ id: "id-1", action: "markRead" });
  });

  it("test_AS_055_read_message_offers_mark_unread", async () => {
    const change = vi.fn().mockResolvedValue({ ok: true });
    setup(change, true);
    fireEvent.click(screen.getByRole("button", { name: "Označi kao novo" }));
    await waitFor(() => expect(change).toHaveBeenCalledWith({ id: "id-1", action: "markUnread" }));
  });

  it("test_AS_055_delete_needs_confirmation_and_cancel_does_nothing", async () => {
    const change = vi.fn().mockResolvedValue({ ok: true });
    setup(change);
    fireEvent.click(screen.getByRole("button", { name: "Obriši" }));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Otkaži" }));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Obriši" }));
    fireEvent.click(await screen.findByRole("button", { name: "Obriši poruku" }));
    await waitFor(() => expect(change).toHaveBeenCalledWith({ id: "id-1", action: "delete" }));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith(sr.AdminMessages.deleted));
  });

  it("test_AS_055_failure_error_result_and_network_throw_show_error_toast", async () => {
    setup(vi.fn().mockResolvedValue({ ok: false, error: "forbidden" }));
    fireEvent.click(screen.getByRole("button", { name: "Označi pročitano" }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith(sr.AdminMessages.errors.forbidden));
    cleanup();
    setup(vi.fn().mockRejectedValue(new Error("net")));
    fireEvent.click(screen.getByRole("button", { name: "Označi pročitano" }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith(sr.AdminMessages.errors.generic));
  });
});
